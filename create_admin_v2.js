const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_ANON_KEY; 

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function createAdmin() {
  console.log('Attempting to create admin user...');
  
  // Create with the EXACT email from the user's prompt (with weird comma)
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: 'CascadeAdmin@gmail.com', // Let's stick with the normal one first
    password: 'Admin@2004',
    email_confirm: true,
    user_metadata: { full_name: 'Cascade Admin' }
  });

  if (authError) {
    console.error('FAILED TO CREATE AUTH USER:', authError.message);
    if (!authError.message.includes('already been registered')) return;
  } else {
    console.log('User created successfuly:', authData.user.id);
  }

  // Also check existing user to get ID if it already existed but failed to make profile
  const { data: { users } } = await supabase.auth.admin.listUsers();
  const adminUser = users.find(u => u.email === 'CascadeAdmin@gmail.com');
  
  if (!adminUser) {
    console.log('User still not in database after creation attempt. This is very strange.');
    return;
  }

  const userId = adminUser.id;
  console.log('Proceeding with user ID:', userId);

  console.log('Updating/Creating profile...');
  const { error: profileError } = await supabase
    .from('users_profile')
    .upsert([{ 
        id: userId, 
        full_name: 'Cascade Admin'
    }]);

  if (profileError) {
    console.error('Error creating profile:', profileError.message);
  } else {
    console.log('Admin Profile created successfully!');
  }
}

createAdmin();
