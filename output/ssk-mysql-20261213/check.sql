-- MySQL 8.0. SELECT only. Check using an account with access to both schemas.
SELECT VERSION() AS mysql_version, @@lower_case_table_names AS lower_case_table_names;

SELECT TABLE_SCHEMA, COUNT(*) AS base_tables
FROM information_schema.TABLES
WHERE TABLE_SCHEMA IN ('aqjc_manage_system','ry-zhdj') AND TABLE_TYPE = 'BASE TABLE'
GROUP BY TABLE_SCHEMA;

SELECT IF(COUNT(*)=3, 'OK','CHECK') AS project_roles
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_projectinfo'
  AND COLUMN_NAME IN ('GuardianName','AdministratorName','UnitName');

SELECT IF(COUNT(*)=2,'OK','CHECK') AS employee_device_fields
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_employeeprofile'
  AND COLUMN_NAME IN ('Device1','WatchImei');

WITH checks AS (
 SELECT
 EXISTS(SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_deviceinfo') AS has_device_table,
 EXISTS(SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_locationbinding') AS has_tags,
 EXISTS(SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_locationbinding'
    AND COLUMN_NAME='DeviceId' AND IS_NULLABLE='YES' AND COLUMN_TYPE='char(36)') AS nullable_device,
 EXISTS(SELECT 1 FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_locationbinding' AND NON_UNIQUE=0
    GROUP BY INDEX_NAME HAVING COUNT(*)=1 AND MAX(COLUMN_NAME)='DeviceId') AS unique_device,
 EXISTS(SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_locationbinding'
    AND COLUMN_NAME='TagId' AND COLUMN_KEY='PRI' AND COLUMN_TYPE='char(8)') AS tag_key,
 (SELECT MAX(DELETE_RULE) FROM information_schema.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA='aqjc_manage_system' AND TABLE_NAME='sm_locationbinding'
    AND REFERENCED_TABLE_NAME='sm_deviceinfo') AS delete_rule
)
SELECT CASE
 WHEN NOT has_device_table THEN 'CHECK_BASE'
 WHEN NOT has_tags THEN 'INSTALL_UWB'
 WHEN nullable_device AND unique_device AND tag_key AND delete_rule='SET NULL' THEN 'OK'
 WHEN delete_rule='CASCADE' AND unique_device AND tag_key THEN 'UPGRADE_UWB'
 ELSE 'CHECK_SCHEMA' END AS uwb_status, checks.* FROM checks;
