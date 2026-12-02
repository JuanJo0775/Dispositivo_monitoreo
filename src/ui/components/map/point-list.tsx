import { StyleSheet, Text, View } from 'react-native';

import type { PlotSpace, PlotSpacePoint } from '@/application/map/describe-plot-space';
import { formatCoordinate, formatDateTimeLocal, formatNumber } from '@/shared/format';
import { ListItem } from '@/ui/components/ui/list-item';
import { colors, spacing, typography } from '@/ui/theme';

import { classRangeLabel, INCONCLUSIVE_LABEL } from './map-colors';

export interface PointListProps {
  space: PlotSpace;
  /** Toca una medición para abrir su diagnóstico. */
  onSelectMeasurement?: (measurementId: string) => void;
}

/**
 * Puntos documentados del lote.
 *
 * Cada fila dice la hora, las coordenadas o «sin posición», la calidad del GPS,
 * la clase del punto y sus alertas. Un punto sin posición se queda en la lista:
 * existe, se midió y el mapa simplemente no puede ubicarlo.
 */
export function PointList({ space, onSelectMeasurement }: PointListProps) {
  if (space.points.length === 0) {
    return <Text style={styles.empty}>Todavía no hay mediciones en este lote.</Text>;
  }

  return (
    <View style={styles.list}>
      {space.points.map((punto) => (
        <PointRow
          key={punto.measurement.id}
          punto={punto}
          onPress={
            onSelectMeasurement === undefined
              ? undefined
              : () => onSelectMeasurement(punto.measurement.id)
          }
        />
      ))}
    </View>
  );
}

function PointRow({ punto, onPress }: { punto: PlotSpacePoint; onPress?: () => void }) {
  const { measurement, position, diagnosis } = punto;
  const hora = formatDateTimeLocal(measurement.capturedAtUtc);
  const estado = estadoDelPunto(punto);
  const coordenadas =
    position.latLon === null
      ? 'sin posición'
      : `${formatCoordinate(position.latLon.latitude)}, ${formatCoordinate(position.latLon.longitude)}`;
  const alertas = diagnosis?.alerts ?? [];
  // La clase va como dato a la derecha; cuando el punto no la tiene, el motivo
  // va abajo, en texto completo, para que no se corte en la fila.
  const clase = measurement.valid && diagnosis !== null ? estado : null;
  const sinClase = diagnosis === null || diagnosis.classes.length === 0;

  return (
    <ListItem
      title={hora}
      subtitle={coordenadas}
      value={clase ?? undefined}
      valueTone={!measurement.valid || sinClase ? 'warning' : 'primary'}
      onPress={onPress}
      accessibilityLabel={`Medición del ${hora}, ${estado}`}
      detail={
        <>
          {clase === null ? <Text style={styles.estado}>{estado}</Text> : null}
          <Text style={styles.quality}>{calidadDelPunto(punto)}</Text>
          {alertas.map((alerta) => (
            <Text key={`${alerta.code}|${alerta.message}`} style={styles.alert}>
              {alerta.message}
            </Text>
          ))}
        </>
      }
    />
  );
}

/** Clase del punto, o el motivo por el que no la tiene. */
function estadoDelPunto(punto: PlotSpacePoint): string {
  if (!punto.measurement.valid) {
    return 'Medición inválida: no entra al dictamen.';
  }

  if (punto.diagnosis === null) {
    return 'Sin diagnóstico: falta el contexto de la sesión.';
  }

  return classRangeLabel(punto.diagnosis.classes) ?? INCONCLUSIVE_LABEL;
}

/** Texto de la calidad de la posición, con el HDOP tal como lo reportó el bastón. */
function calidadDelPunto(punto: PlotSpacePoint): string {
  const { position } = punto;

  if (position.latLon === null) {
    return 'Sin posición del GPS: no se puede ubicar en el mapa.';
  }

  if (position.hdop === null) {
    return `posición ${position.quality}`;
  }

  return `posición ${position.quality} · HDOP ${formatNumber(position.hdop)}`;
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
  },
  estado: {
    ...typography.caption,
    color: colors.text,
  },
  quality: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
  alert: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    color: colors.danger,
  },
});
