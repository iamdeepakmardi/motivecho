"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/mock-data/store";

export default function AdminCompetitors() {
  const { competitors } = useAppStore();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Competitor Directory"
        description="System-wide view of all tracked domains and their crawler health."
      />

      <div className="border rounded-lg bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Domain</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Risk Score</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {competitors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-12 text-muted-foreground"
                >
                  No competitors tracked in the system directory yet.
                </TableCell>
              </TableRow>
            ) : (
              competitors.map((comp) => (
                <TableRow key={comp.id}>
                  <TableCell className="font-medium">{comp.domain}</TableCell>
                  <TableCell>{comp.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        comp.status === "active" ? "default" : "secondary"
                      }
                      className="capitalize"
                    >
                      {comp.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={comp.riskScore > 70 ? "destructive" : "outline"}
                    >
                      {comp.riskScore}/100
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button variant="ghost" size="sm">
                      View Logs
                    </Button>
                    <Button variant="ghost" size="sm">
                      Force Sync
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
