CREATE TABLE IF NOT EXISTS horarios_programacion_pago (
  empleado_id varchar(36) NOT NULL,
  frecuencia enum('semanal','quincenal','mensual') NOT NULL,
  dia_semana tinyint unsigned DEFAULT NULL,
  dia_mes tinyint unsigned DEFAULT NULL,
  PRIMARY KEY (empleado_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @add_horas_pagadas = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_registros ADD COLUMN horas_pagadas DECIMAL(10,6) NOT NULL DEFAULT 0 AFTER pagado',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_registros'
    AND COLUMN_NAME = 'horas_pagadas'
);
PREPARE add_horas_pagadas FROM @add_horas_pagadas;
EXECUTE add_horas_pagadas;
DEALLOCATE PREPARE add_horas_pagadas;

SET @add_tipo_pago_nomina = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN tipo ENUM(''nomina'',''adelanto'') NOT NULL DEFAULT ''nomina''',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'tipo'
);
PREPARE add_tipo_pago_nomina FROM @add_tipo_pago_nomina;
EXECUTE add_tipo_pago_nomina;
DEALLOCATE PREPARE add_tipo_pago_nomina;

SET @add_movimiento_pago_nomina = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN movimiento_id varchar(36) DEFAULT NULL AFTER tipo',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'movimiento_id'
);
PREPARE add_movimiento_pago_nomina FROM @add_movimiento_pago_nomina;
EXECUTE add_movimiento_pago_nomina;
DEALLOCATE PREPARE add_movimiento_pago_nomina;

SET @add_solicitud_pago_nomina = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN solicitud_id varchar(36) DEFAULT NULL AFTER movimiento_id',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'solicitud_id'
);
PREPARE add_solicitud_pago_nomina FROM @add_solicitud_pago_nomina;
EXECUTE add_solicitud_pago_nomina;
DEALLOCATE PREPARE add_solicitud_pago_nomina;

SET @add_periodo_clave_pago_nomina = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN periodo_clave date DEFAULT NULL AFTER solicitud_id',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'periodo_clave'
);
PREPARE add_periodo_clave_pago_nomina FROM @add_periodo_clave_pago_nomina;
EXECUTE add_periodo_clave_pago_nomina;
DEALLOCATE PREPARE add_periodo_clave_pago_nomina;

SET @add_saldo_pendiente_pago_nomina = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN saldo_pendiente DECIMAL(12,2) DEFAULT NULL AFTER periodo_clave',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'saldo_pendiente'
);
PREPARE add_saldo_pendiente_pago_nomina FROM @add_saldo_pendiente_pago_nomina;
EXECUTE add_saldo_pendiente_pago_nomina;
DEALLOCATE PREPARE add_saldo_pendiente_pago_nomina;

SET @ajustar_precision_horas_pago = (
  SELECT IF(
    NUMERIC_SCALE < 4,
    'ALTER TABLE horarios_pagos MODIFY COLUMN horas DECIMAL(10,4) NOT NULL DEFAULT 0.0000',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'horas'
);
PREPARE ajustar_precision_horas_pago FROM @ajustar_precision_horas_pago;
EXECUTE ajustar_precision_horas_pago;
DEALLOCATE PREPARE ajustar_precision_horas_pago;

SET @add_idx_pago_solicitud = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE UNIQUE INDEX uq_horarios_pagos_solicitud ON horarios_pagos (solicitud_id)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND INDEX_NAME = 'uq_horarios_pagos_solicitud'
);
PREPARE add_idx_pago_solicitud FROM @add_idx_pago_solicitud;
EXECUTE add_idx_pago_solicitud;
DEALLOCATE PREPARE add_idx_pago_solicitud;

SET @add_idx_pago_periodo = (
  SELECT IF(
    COUNT(*) = 0,
    'CREATE UNIQUE INDEX uq_horarios_pagos_periodo ON horarios_pagos (empleado_id, tipo, periodo_clave)',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND INDEX_NAME = 'uq_horarios_pagos_periodo'
);
PREPARE add_idx_pago_periodo FROM @add_idx_pago_periodo;
EXECUTE add_idx_pago_periodo;
DEALLOCATE PREPARE add_idx_pago_periodo;
