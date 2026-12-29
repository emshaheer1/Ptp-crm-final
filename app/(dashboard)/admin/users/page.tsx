"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Role } from "@prisma/client";
import { KeyRound, Pencil } from "lucide-react";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { RoleText } from "@/components/admin/RoleBadge";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";

type User = {
  id: string;
  username: string;
  firstName: string;
  role: Role;
  createdAt?: string;
};

const ROLE_SEARCH_LABELS: Record<Role, string> = {
  [Role.ADMIN]: "Admin",
  [Role.MANAGER]: "Manager",
  [Role.EMPLOYEE]: "Employee",
};

export default function AdminUsersPage() {
  const confirm = useConfirm();
  const cached = usePageCacheSnapshot<User[]>("admin:users");
  const [users, setUsers] = useState<User[] | null>(null);
  const displayUsers = users ?? cached ?? [];
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [usernameEditUser, setUsernameEditUser] = useState<User | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [form, setForm] = useState<{
    username: string;
    password: string;
    firstName: string;
    role: Role;
  }>({
    username: "",
    password: "",
    firstName: "",
    role: Role.EMPLOYEE,
  });

  function updateUsersCache(next: User[]) {
    writePageCache("admin:users", next);
    setUsers(next);
  }

  async function load() {
    setLoading(true);
    const res = await fetch("/api/users");
    if (res.ok) {
      const data: User[] = await res.json();
      updateUsersCache(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (cached && isPageCacheFresh("admin:users")) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredUsers = useMemo(() => {
    const rows = displayUsers.filter((user) =>
      matchesTableSearch(search, [
        user.firstName,
        user.username,
        user.role,
        ROLE_SEARCH_LABELS[user.role],
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (user) => rowTime(user.createdAt));
  }, [displayUsers, search, tableOrder]);

  const pdfColumns = [
    { header: "Name", cell: (u: User) => u.firstName },
    { header: "Username", cell: (u: User) => u.username },
    { header: "Role", cell: (u: User) => ROLE_SEARCH_LABELS[u.role] },
  ];

  function openPasswordModal(user: User) {
    setSelectedUser(user);
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
  }

  function closePasswordModal() {
    setSelectedUser(null);
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
  }

  function openUsernameModal(user: User) {
    setUsernameEditUser(user);
    setEditUsername(user.username);
    setUsernameError("");
  }

  function closeUsernameModal() {
    setUsernameEditUser(null);
    setEditUsername("");
    setUsernameError("");
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      return;
    }
    const ok = await confirm({ action: "create", title: "Create user?" });
    if (!ok) return;

    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({ username: "", password: "", firstName: "", role: Role.EMPLOYEE });
      load();
    }
  }

  async function handleChangeUsername(e: FormEvent) {
    e.preventDefault();
    if (!usernameEditUser) return;

    const ok = await confirm({
      action: "update",
      title: "Change username?",
      description: `Update username for ${usernameEditUser.firstName}?`,
    });
    if (!ok) return;

    setSaving(true);
    setUsernameError("");
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: usernameEditUser.id,
        username: editUsername,
      }),
    });
    setSaving(false);

    if (res.ok) {
      const updated: User = await res.json();
      updateUsersCache(displayUsers.map((u) => (u.id === updated.id ? updated : u)));
      closeUsernameModal();
    } else {
      const data = await res.json().catch(() => null);
      const message =
        typeof data?.error === "string"
          ? data.error
          : "Failed to update username. It may already be taken.";
      setUsernameError(message);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    const ok = await confirm({
      action: "update",
      title: "Change password?",
      description: `Update the password for ${selectedUser.firstName}?`,
    });
    if (!ok) return;

    setSaving(true);
    setPasswordError("");
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selectedUser.id, password: newPassword }),
    });
    setSaving(false);

    if (res.ok) {
      const updated: User = await res.json();
      updateUsersCache(displayUsers.map((u) => (u.id === updated.id ? updated : u)));
      closePasswordModal();
    } else {
      const data = await res.json().catch(() => null);
      setPasswordError(
        typeof data?.error === "string"
          ? data.error
          : "Failed to update password. Please try again.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">Admin-only: manage CRM users, roles, and passwords</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? "Cancel" : "Add User"}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New User</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Username</Label>
                <Input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="lowercase.username"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  required
                />
                <p className="text-[12px] text-muted-foreground">
                  At least {MIN_PASSWORD_LENGTH} characters. Only a hash is stored.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select
                  value={form.role}
                  onValueChange={(v) => setForm({ ...form, role: v as Role })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={Role.ADMIN}>Admin</SelectItem>
                    <SelectItem value={Role.MANAGER}>Manager</SelectItem>
                    <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Button type="submit">Create User</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5 sm:p-6">
          <TableToolbar
            title="User Management"
            pdfColumns={pdfColumns}
            pdfRows={filteredUsers}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
            searchValue={search}
            onSearchChange={setSearch}
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Reset password</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && displayUsers.length === 0 ? (
                <InlineTableLoader colSpan={4} message="Loading users..." />
              ) : (
                filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.firstName}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span>{user.username}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-500 hover:text-primary"
                        onClick={() => openUsernameModal(user)}
                        aria-label={`Edit username for ${user.firstName}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <RoleText role={user.role} />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-slate-500 hover:text-primary"
                      onClick={() => openPasswordModal(user)}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Set new
                    </Button>
                  </TableCell>
                </TableRow>
              ))
              )}
              {!(loading && displayUsers.length === 0) && filteredUsers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {displayUsers.length === 0
                      ? "No users found."
                      : "No users match your search."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!usernameEditUser} onOpenChange={(open) => !open && closeUsernameModal()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {usernameEditUser ? `Edit Username — ${usernameEditUser.firstName}` : "Edit Username"}
            </DialogTitle>
            <DialogDescription>
              Usernames are lowercase and used to sign in.
            </DialogDescription>
          </DialogHeader>
          {usernameEditUser && (
            <form onSubmit={handleChangeUsername} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-username">Username</Label>
                <Input
                  id="edit-username"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  required
                />
              </div>
              {usernameError && <p className="text-sm text-red-600">{usernameError}</p>}
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? "Saving..." : "Save Username"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedUser} onOpenChange={(open) => !open && closePasswordModal()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedUser
                ? `Reset password — ${selectedUser.firstName}`
                : "Reset password"}
            </DialogTitle>
            <DialogDescription>
              Passwords are stored as a one-way hash. Set a new password to
              replace the current one. The old password cannot be viewed.
            </DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="space-y-6">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    minLength={MIN_PASSWORD_LENGTH}
                    autoComplete="new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm Password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    minLength={MIN_PASSWORD_LENGTH}
                    autoComplete="new-password"
                  />
                </div>
                {passwordError && (
                  <p className="text-sm text-red-600">{passwordError}</p>
                )}
                <Button type="submit" disabled={saving} className="w-full">
                  {saving ? "Saving..." : "Change Password"}
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
