import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { isManager, roleLabel } from "@/lib/roles";
import { listUsers, getUserById } from "@/lib/users";
import AccountClient from "./AccountClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) return null;
  const isAdmin = isManager(user.role);
  const [users, me] = await Promise.all([
    isAdmin ? listUsers() : Promise.resolve([]),
    getUserById(user.sub),
  ]);
  const lite = isAdmin ? users.map((u) => ({ id: u.id, name: u.name, email: u.email })) : [];
  const role = user.role === "deptadmin" && user.dept ? `${roleLabel(user.role)} · ${user.dept}` : roleLabel(user.role);
  return (
    <AccountClient
      me={{
        id: user.sub,
        name: user.name,
        color: user.color,
        avatar: user.avatar || "",
        role,
        birthday: me?.birthday || "",
        joinedOn: me?.joinedOn || "",
        gender: me?.gender || "",
        anniversary: me?.anniversary || "",
        phone: me?.phone || "",
        bloodGroup: me?.bloodGroup || "",
        emergencyName: me?.emergencyName || "",
        emergencyPhone: me?.emergencyPhone || "",
      }}
      isAdmin={isAdmin}
      users={lite}
    />
  );
}
