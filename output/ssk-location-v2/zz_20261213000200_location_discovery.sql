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
