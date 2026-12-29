-- Truncate only CRM tables from the local dump. Skip missing tables and extension tables.

DO $$
DECLARE
  tables text[] := ARRAY[
    'ActivityLog',
    'AdditionalWorkLog',
    'AnnualReportTrackerRecord',
    'BookkeepingCalendarMark',
    'BookkeepingEntry',
    'BookkeepingRecord',
    'BudgetSubscription',
    'ChatConversation',
    'ChatMessage',
    'ChatParticipant',
    'Client',
    'ClientChargeSheet',
    'ClientRecord',
    'CustomTableField',
    'CustomTableFieldValue',
    'DeadlineWorkItem',
    'DizaBookkeepingMonthStatus',
    'DizaBookkeepingTask',
    'FranchiseTaxTrackerRecord',
    'Holiday',
    'LoginSession',
    'MailTrackingRecord',
    'MarketingBudget',
    'Notification',
    'PayrollRecord',
    'PayrollTaxRecord',
    'PersonalNote',
    'PersonalTodo',
    'PtoEntry',
    'PtoRequest',
    'PtoStaffBlock',
    'SalesTaxRecord',
    'Task',
    'TaxDeadline',
    'TaxReturn',
    'TaxTrackerRecord',
    'User',
    'WorkHistoryEntry'
  ];
  stmt text;
BEGIN
  SELECT 'TRUNCATE TABLE ' || string_agg(format('public.%I', c.relname), ', ')
         || ' RESTART IDENTITY CASCADE'
  INTO stmt
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname = ANY (tables);

  IF stmt IS NULL THEN
    RAISE NOTICE 'No CRM tables found to truncate.';
  ELSE
    EXECUTE stmt;
  END IF;
END $$;
