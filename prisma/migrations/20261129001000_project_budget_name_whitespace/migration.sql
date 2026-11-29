BEGIN;
-- Match the canonical boundary whitespace stripped by JavaScript String.trim().
ALTER TABLE project_budget DROP CONSTRAINT project_budget_name;
ALTER TABLE project_budget ADD CONSTRAINT project_budget_name CHECK(
 char_length(name) BETWEEN 1 AND 120
 AND name=btrim(name,U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
 AND name !~ U&'[\0001-\001F\007F-\009F\2028\2029]'
);
COMMIT;
