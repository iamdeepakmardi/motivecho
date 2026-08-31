"use client";

import { PageHeader } from "@/components/dashboard/PageHeader";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const mockGlobalComps = [
  { id: "1", domain: "linear.app", activeTrackers: 145, crawlErrors: 0, status: "healthy" },
  { id: "2", domain: "notion.so", activeTrackers: 312, crawlErrors: 2, status: "healthy" },
  { id: "3", domain: "stripe.com", activeTrackers: 89, crawlErrors: 15, status: "degraded" },
  { id: "4", domain: "vercel.com", activeTrackers: 210, crawlErrors: 45, status: "failing" },
];

export default function AdminCompetitors() {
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
              <TableHead>Active Trackers (Users)</TableHead>
              <TableHead>Recent Crawl Errors</TableHead>
              <TableHead>System Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mockGlobalComps.map(comp => (
              <TableRow key={comp.id}>
                <TableCell className="font-medium">{comp.domain}</TableCell>
                <TableCell>{comp.activeTrackers}</TableCell>
                <TableCell className={comp.crawlErrors > 10 ? "text-destructive font-medium" : ""}>
                  {comp.crawlErrors}
                </TableCell>
                <TableCell>
                  <Badge variant={comp.status === "healthy" ? "default" : comp.status === "degraded" ? "secondary" : "destructive"} className="capitalize">
                    {comp.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right space-x-2">
                  <Button variant="ghost" size="sm">View Logs</Button>
                  <Button variant="ghost" size="sm">Force Sync</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
