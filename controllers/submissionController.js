const supabase = require("../Config/supabase");

// SMART SUBMIT: Automatically chooses between Update or Insert
const submitChallenge = async (req, res) => {
  try {
    const { description, existingId } = req.body;
    const files = req.files;
    const userId = req.user.id;

    // Helper: Upload to Storage Bucket
    const uploadToBucket = async (fileArray, fileType) => {
      if (!fileArray || fileArray.length === 0) return null;
      const file = fileArray[0];
      const filePath = `${userId}/${Date.now()}_${fileType}.txt`;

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
    const htmlUrl = files?.html
      ? await uploadToBucket(files.html, "html")
      : null;
    const cssUrl = files?.css ? await uploadToBucket(files.css, "css") : null;
    const jsUrl = files?.js ? await uploadToBucket(files.js, "js") : null;

    const taskData = {
      user_id: userId,
      description: description || "",
    };

    if (htmlUrl) taskData.html_file = htmlUrl;
    if (cssUrl) taskData.css_file = cssUrl;
    if (jsUrl) taskData.js_file = jsUrl;

    let dbResponse;

    // The Logic Fix: Use update if existingId is provided
    if (existingId && existingId !== "null" && existingId !== "undefined") {
      dbResponse = await supabase
        .from("daily_tasks")
        .update(taskData)
        .eq("id", existingId)
        .eq("user_id", userId)
        .select()
        .single();
    } else {
      taskData.created_at = new Date();
      dbResponse = await supabase
        .from("daily_tasks")
        .insert([taskData])
        .select()
        .single();
    }

    if (dbResponse.error) throw dbResponse.error;

    res.json({
      message: existingId ? "Update successful!" : "Submission successful!",
      data: dbResponse.data,
    });
  } catch (err) {
    console.error("Submission Error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

const checkTodaySubmission = async (req, res) => {
  try {
    const userId = req.user.id;
    let searchDate = req.query.date ? new Date(req.query.date) : new Date();
    if (!req.query.date) searchDate.setHours(0, 0, 0, 0);

    const nextDay = new Date(searchDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const { data, error } = await supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", userId)
      .gte("created_at", searchDate.toISOString())
      .lt("created_at", nextDay.toISOString())
      .single();

    if (error && error.code !== "PGRST116") throw error;

    if (data) {
      return res.json({
        submitted: true,
        data: {
          id: data.id, // ID must be returned so frontend can use it for updates
          description: data.description,
          files: {
            HTML: data.html_file
              ? { name: "Submitted HTML", url: data.html_file }
              : null,
            CSS: data.css_file
              ? { name: "Submitted CSS", url: data.css_file }
              : null,
            JS: data.js_file
              ? { name: "Submitted JS", url: data.js_file }
              : null,
          },
        },
      });
    }
    res.json({ submitted: false });
  } catch (err) {
    res.status(500).json({ error: "Check failed" });
  }
};

const getMonthlySubmissions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { month, year } = req.query;
    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, parseInt(month) + 1, 1);
    const { data, error } = await supabase
      .from("daily_tasks")
      .select("*")
      .eq("user_id", userId)
      .not("visibility", "eq", false)
      .gte("created_at", startDate.toISOString())
      .lt("created_at", endDate.toISOString());
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Gallery error" });
  }
};

const getConsistencyStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await supabase
      .from("daily_tasks")
      .select("created_at")
      .eq("user_id", userId);
    if (error) throw error;
    res.json(data.map((t) => ({ date: t.created_at.split("T")[0] })));
  } catch (err) {
    res.status(500).json({ error: "Stats error" });
  }
};

module.exports = {
  submitChallenge,
  checkTodaySubmission,
  getMonthlySubmissions,
  getConsistencyStats,
};
