-- SSK 2026-12-13 | MySQL 8.0 | Existing aqjc_manage_system with sm_deviceinfo
-- UWB only. Back up before DDL. Stop on the first error.
USE `aqjc_manage_system`;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS sm_locationbinding (
    TagId char(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    DeviceId char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
    CreateID char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
    CreateDate datetime(6) NOT NULL,
    ModifyID char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
    ModifyDate datetime(6) DEFAULT NULL,
    Deleted tinyint(1) NOT NULL DEFAULT 0,
    DeleteId char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
    DeleteDate datetime(6) DEFAULT NULL,
    PRIMARY KEY (TagId),
    UNIQUE KEY UX_Location_DeviceId (DeviceId),
    CONSTRAINT FK_Location_Device FOREIGN KEY (DeviceId) REFERENCES sm_deviceinfo (DeviceId) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Upgrade the existing location table without rewriting tag/device associations.
SET @upgrade_location = IF(EXISTS (
    SELECT 1 FROM information_schema.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'sm_locationbinding'
      AND CONSTRAINT_NAME = 'FK_Location_Device' AND DELETE_RULE = 'CASCADE'
), 'ALTER TABLE sm_locationbinding
      DROP FOREIGN KEY FK_Location_Device,
      MODIFY DeviceId char(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL,
      ADD CONSTRAINT FK_Location_Device_Nullable FOREIGN KEY (DeviceId)
        REFERENCES sm_deviceinfo (DeviceId) ON DELETE SET NULL', 'SELECT 1');
PREPARE location_ddl FROM @upgrade_location;
EXECUTE location_ddl;
DEALLOCATE PREPARE location_ddl;

SELECT c.IS_NULLABLE AS device_id_nullable, r.DELETE_RULE AS on_delete
FROM information_schema.COLUMNS c
JOIN information_schema.REFERENTIAL_CONSTRAINTS r
  ON r.CONSTRAINT_SCHEMA=c.TABLE_SCHEMA AND r.TABLE_NAME=c.TABLE_NAME
WHERE c.TABLE_SCHEMA=DATABASE() AND c.TABLE_NAME='sm_locationbinding'
  AND c.COLUMN_NAME='DeviceId' AND r.REFERENCED_TABLE_NAME='sm_deviceinfo';
