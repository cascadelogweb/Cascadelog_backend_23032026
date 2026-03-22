const supabase = require("../Config/supabase");

const calculateStreak = (timestamps) => {
  if (!timestamps || timestamps.length === 0) return 0;
  
  const dates = [...new Set(timestamps.map(t => new Date(t).toDateString()))]
    .map(d => new Date(d))
    .sort((a, b) => b - a);

  let streak = 0;
  let today = new Date();
  today.setHours(0,0,0,0);
  
  let lastAppActivity = dates[0];
  lastAppActivity.setHours(0,0,0,0);
  
  const diffInDays = Math.floor((today - lastAppActivity) / (1000 * 60 * 60 * 24));
  if (diffInDays > 1) return 0; 

  streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const d1 = new Date(dates[i-1]); d1.setHours(0,0,0,0);
    const d2 = new Date(dates[i]);   d2.setHours(0,0,0,0);
    const gap = Math.round((d1 - d2) / (1000 * 60 * 60 * 24));
    if (gap === 1) streak++;
    else if (gap === 0) continue;
    else break;
  }
  return streak;
};

const getAllUsers = async (req, res) => {
  try {
    const { data: profileData, error: profileError } = await supabase
      .from("users_profile")
      .select("*");
    
    if (profileError) throw profileError;
    const profiles = profileData || [];

    const { data: statsData, error: statsError } = await supabase
      .from("daily_tasks")
      .select("user_id, created_at");

    if (statsError) throw statsError;
    const stats = statsData || [];

    const userData = profiles.map(profile => {
      const userStats = stats.filter(s => s.user_id === profile.id);
      const streak = calculateStreak(userStats.map(s => s.created_at));
      
      const lastActivity = userStats.length > 0 
        ? userStats.sort((a,b) => new Date(b.created_at) - new Date(a.created_at))[0].created_at 
        : profile.created_at;

      return {
        ...profile,
        streak,
        upload_count: userStats.length,
        last_activity: lastActivity
      };
    });

    console.log(`[ADMIN-USERS] Fetched stats for ${userData.length} users.`);
    res.json(userData);
  } catch (err) {
    console.error('ERROR in getAllUsers:', err.message);
    res.status(500).json({ error: err.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    await supabase.from("users_profile").delete().eq("id", id);
    res.json({ message: "User wiped from platform" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getGlobalActivity = async (req, res) => {
  try {
    const { type } = req.query; // 'dailyTasks' or 'cssBattles'
    const tableName = type === 'dailyTasks' ? 'daily_tasks' : 'css_battles';
    
    console.log(`[ADMIN-ACTIVITY] Querying: ${tableName}...`);
    
    const { data, error } = await supabase
      .from(tableName)
      .select(`
        *,
        visibility,
        users_profile (full_name, email, status)
      `)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    
    const formattedData = (data || []).map(row => ({
      ...row,
      activity_source: tableName
    }));

    res.json(formattedData);
  } catch (err) {
    console.error('[ADMIN-ACTIVITY] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
};

const updateActivity = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, battle_name, html_file, css_file, js_file } = req.body;
    const files = req.files;
    const tableName = type === 'dailyTasks' ? 'daily_tasks' : 'css_battles';
    
    // 1. Fetch current record to get user_id (needed for storage path)
    const { data: record } = await supabase.from(tableName).select("user_id").eq("id", id).single();
    if (!record) throw new Error("Record not found");

    const updateData = {};
    if (type === 'dailyTasks') updateData.description = battle_name;
    else updateData.battle_name = battle_name;

    // Preserve or Clear Existing URLs 
    updateData.html_file = html_file === 'null' ? null : html_file;
    updateData.css_file = css_file === 'null' ? null : css_file;
    updateData.js_file = js_file === 'null' ? null : js_file;

    // 2. Handle New File Uploads
    const uploadToBucket = async (fileArray, fileType) => {
      if (!fileArray || fileArray.length === 0) return null;
      const file = fileArray[0];
      const filePath = `admin_edits/${record.user_id}/${Date.now()}_${fileType}.txt`;

      const { error } = await supabase.storage.from("task_files").upload(filePath, file.buffer, {
        contentType: "text/plain",
        upsert: true,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("task_files").getPublicUrl(filePath);
      return data.publicUrl;
    };

    if (files?.html) updateData.html_file = await uploadToBucket(files.html, "html");
    if (files?.css) updateData.css_file = await uploadToBucket(files.css, "css");
    if (files?.js) updateData.js_file = await uploadToBucket(files.js, "js");

    const { data, error } = await supabase.from(tableName).update(updateData).eq("id", id).select();
    if (error) throw error;
    res.json({ message: "Content updated by admin", data });
  } catch (err) {
    console.error('Update Error:', err.message);
    res.status(500).json({ error: err.message });
  }
};

const toggleUserBlock = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // status: false means blocked, true means active
    
    const { data, error } = await supabase
      .from("users_profile")
      .update({ status })
      .eq("id", id)
      .select();
    
    if (error) throw error;
    res.json({ message: `User ${status ? 'unblocked' : 'blocked'} successfully`, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const deleteActivity = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query; 
    const tableName = type === 'dailyTasks' ? 'daily_tasks' : 'css_battles';
    
    const { error } = await supabase.from(tableName).delete().eq("id", id);
    if (error) throw error;
    res.json({ message: "Deletion successful" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const toggleActivityVisibility = async (req, res) => {
  try {
    const { id } = req.params;
    const { type, visibility } = req.body; // type: dailyTasks or cssBattles, visibility: boolean
    const tableName = type === 'dailyTasks' ? 'daily_tasks' : 'css_battles';

    const { data, error } = await supabase
      .from(tableName)
      .update({ visibility })
      .eq("id", id)
      .select();

    if (error) throw error;
    res.json({ message: `Visibility updated to ${visibility}`, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getAllUsers, deleteUser, getGlobalActivity, updateActivity, deleteActivity, toggleUserBlock, toggleActivityVisibility };
