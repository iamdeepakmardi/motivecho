"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, subDays } from "date-fns";

const mockUsers = [
  { id: "1", name: "Jane Doe", email: "jane@example.com", role: "admin", status: "active", lastLogin: subDays(new Date(), 1) },
  { id: "2", name: "John Smith", email: "john@example.com", role: "user", status: "active", lastLogin: subDays(new Date(), 3) },
  { id: "3", name: "Alice Johnson", email: "alice@example.com", role: "user", status: "suspended", lastLogin: subDays(new Date(), 15) },
];

export default function AdminUsers() {
  return (
    <div className="space-y-6">
      <PageHeader 
        title="User Management" 
        description="Manage platform users, roles, and access."
        action={<Button>Invite User</Button>}
      />

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Login</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockUsers.map(user => (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="font-medium">{user.name}</div>
                  <div className="text-xs text-muted-foreground">{user.email}</div>
                </TableCell>
                <TableCell>
                  <Badge variant={user.role === "admin" ? "default" : "secondary"} className="capitalize">
                    {user.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={user.status === "active" ? "outline" : "destructive"} className="capitalize">
                    {user.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{format(user.lastLogin, "MMM d, yyyy")}</TableCell>
                <TableCell className="text-right space-x-2">
                  <Button variant="ghost" size="sm">Edit</Button>
                  <Button variant="ghost" size="sm" className="text-destructive">Suspend</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
