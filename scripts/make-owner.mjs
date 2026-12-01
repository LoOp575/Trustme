import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();

if (!supabaseUrl || !serviceRoleKey || !ownerEmail) {
  console.error(
    "Required environment: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OWNER_EMAIL.",
  );
  process.exit(1);
}

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
  console.error("OWNER_EMAIL is not a valid email address.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data, error: listError } = await supabase.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});

if (listError) {
  console.error("Could not list Auth users:", listError.message);
  process.exit(1);
}

const matches = data.users.filter(
  (user) => user.email?.trim().toLowerCase() === ownerEmail,
);

if (matches.length !== 1) {
  console.error(
    matches.length === 0
      ? "No Auth user found for OWNER_EMAIL. Create and confirm the account first."
      : "More than one matching Auth user was returned. Stop and inspect the project.",
  );
  process.exit(1);
}

const user = matches[0];
const { data: updated, error: updateError } =
  await supabase.auth.admin.updateUserById(user.id, {
    app_metadata: { ...user.app_metadata, role: "owner" },
  });

if (updateError || !updated.user) {
  console.error("Could not assign owner role:", updateError?.message ?? "Unknown error");
  process.exit(1);
}

console.log(`Owner role assigned to ${updated.user.email}.`);
console.log("Sign out and sign in again so the new app_metadata claim is refreshed.");
console.log("Never expose SUPABASE_SERVICE_ROLE_KEY to browser code or commit it.");
