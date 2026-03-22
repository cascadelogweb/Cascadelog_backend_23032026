const supabase = require("../Config/supabase");

const submitBattle = async (req, res) => {
  try {
    const { title } = req.body;
    const files = req.files;
    const userId = req.user.id;

    // Helper: Upload to Storage Bucket under struggles/ battles directory
    const uploadToBucket = async (fileArray, fileType) => {
      if (!fileArray || fileArray.length === 0) return null;
      const file = fileArray[0];
      const filePath = `battles/${userId}/${Date.now()}_${fileType}.txt`;

      const { error } = await supabase.storage
        .from("task_files")
        .upload(filePath, file.buffer, {
          contentType: "text/plain",
          upsert: true,
        });

      if (error) throw new Error(`Failed to upload ${fileType} file`);

      const { data } = supabase.storage
        .from("task_files")
        .getPublicUrl(filePath);
      return data.publicUrl;
    };

    // Upload files
    const htmlUrl = files?.html ? await uploadToBucket(files.html, "html") : null;
    const cssUrl = files?.css ? await uploadToBucket(files.css, "css") : null;
    const jsUrl = files?.js ? await uploadToBucket(files.js, "js") : null;

    const taskData = {
      user_id: userId,
      battle_name: title || "CSS Battle",
      html_file: htmlUrl,
      css_file: cssUrl,
      js_file: jsUrl,
      created_at: new Date()
    };

    // Optional: Attempt to persist in a table named `css_battles` if it exists.
    const dbResponse = await supabase
      .from("css_battles")
      .insert([taskData])
      .select()
      .single();

    if (dbResponse.error && dbResponse.error.code !== "42P01") {
      // 42P01 is relation does not exist - we simply ignore it if the user hasn't made the table yet.
      throw dbResponse.error;
    }

    res.json({
      message: "Battle files successfully uploaded!",
      data: dbResponse.data || taskData,
    });
  } catch (err) {
    console.error("Battle Submission Error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

const getAllBattles = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await supabase
      .from("css_battles")
      .select("*")
      .eq("user_id", userId)
      .not("visibility", "eq", false)
      .order("created_at", { ascending: false });

    if (error && error.code !== "42P01") throw error;

    res.json(data || []);
  } catch (err) {
    console.error("Fetch Battles Error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

const deleteBattle = async (req, res) => {
  try {
    const userId = req.user.id;
    const battleId = req.params.id;
    
    const { error } = await supabase
      .from("css_battles")
      .delete()
      .eq("id", battleId)
      .eq("user_id", userId);

    if (error) throw error;
    res.json({ message: "Battle deleted successfully!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateBattle = async (req, res) => {
  try {
    const userId = req.user.id;
    const battleId = req.params.id;
    const { title } = req.body;
    
    const { error } = await supabase
      .from("css_battles")
      .update({ battle_name: title })
      .eq("id", battleId)
      .eq("user_id", userId);

    if (error) throw error;
    res.json({ message: "Battle updated successfully!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  submitBattle,
  getAllBattles,
  deleteBattle,
  updateBattle
};
