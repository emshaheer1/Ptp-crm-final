SELECT t, n FROM (
  SELECT 'User'::text AS t, COUNT(*)::bigint AS n FROM public."User"
  UNION ALL SELECT 'Client', COUNT(*) FROM public."Client"
  UNION ALL SELECT 'TaxTrackerRecord', COUNT(*) FROM public."TaxTrackerRecord"
  UNION ALL SELECT 'AdditionalWorkLog', COUNT(*) FROM public."AdditionalWorkLog"
  UNION ALL SELECT 'AnnualReportTrackerRecord', COUNT(*) FROM public."AnnualReportTrackerRecord"
  UNION ALL SELECT 'FranchiseTaxTrackerRecord', COUNT(*) FROM public."FranchiseTaxTrackerRecord"
  UNION ALL SELECT 'ClientChargeSheet', COUNT(*) FROM public."ClientChargeSheet"
  UNION ALL SELECT 'MailTrackingRecord', COUNT(*) FROM public."MailTrackingRecord"
  UNION ALL SELECT 'BookkeepingRecord', COUNT(*) FROM public."BookkeepingRecord"
) x
ORDER BY t;
