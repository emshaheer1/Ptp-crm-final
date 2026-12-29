"use client";

import { useState } from "react";
import { BookkeepingCalendar } from "@/components/clients/BookkeepingCalendar";
import { BookkeepingRecords } from "@/components/clients/BookkeepingRecords";
import {
  defaultServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";

export function BookkeepingWorkspace({
  clientId,
  clientName,
}: {
  clientId: string;
  clientName: string;
}) {
  const [year, setYear] = useState<WorkflowYear>(defaultServiceYear);

  return (
    <div className="space-y-8">
      <BookkeepingCalendar
        clientId={clientId}
        clientName={clientName}
        year={year}
        onYearChange={setYear}
      />

      <BookkeepingRecords
        clientId={clientId}
        clientName={clientName}
        year={year}
        onYearChange={setYear}
      />
    </div>
  );
}
