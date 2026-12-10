SET @add_fechas_pagadas = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE horarios_pagos ADD COLUMN fechas_pagadas JSON DEFAULT NULL AFTER registros_ids',
    'SELECT 1'
  )
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'horarios_pagos'
    AND COLUMN_NAME = 'fechas_pagadas'
);
PREPARE add_fechas_pagadas FROM @add_fechas_pagadas;
EXECUTE add_fechas_pagadas;
DEALLOCATE PREPARE add_fechas_pagadas;
