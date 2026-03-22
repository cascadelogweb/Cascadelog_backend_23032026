const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_ANON_KEY; 

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function repairAdmin() {
  console.log('--- ADMIN REPAIR START ---');
  
  const email = 'CascadeAdmin@gmail.com';
  const password = 'Admin@2004';

  // 1. Force Create
  console.log(`Creating user ${email}...`);
  const { data: createData, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: 'Cascade Admin' }
  });

  if (createError) {
    console.log('Creation note:', createError.message);
  } else {
    console.log('User created:', createData.user.id);
  }

  // 2. Verify existence anyway
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) {
    console.error('CRITICAL: Failed to list users:', listError.message);
    return;
  }

  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    console.error('FATAL: Admin user NOT found in list even after create attempt.');
    return;
  }

  console.log('Admin user verified. ID:', user.id);

  // 3. Upsert Profile
  console.log('Syncing users_profile...');
  const { error: profError } = await supabase
    .from('users_profile')
    .upsert([{ id: user.id, full_name: 'Cascade Admin' }]);

  if (profError) {
    console.error('Profile sync failed:', profError.message);
  } else {
    console.log('Profile sync SUCCESS.');
  }

  console.log('--- ADMIN REPAIR COMPLETE ---');
}

repairAdmin();
