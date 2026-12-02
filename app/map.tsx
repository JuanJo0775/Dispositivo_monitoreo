import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { listFarms, listPlots } from '@/application/farm/list-farms';
import { describePlotSpace, type PlotSpace } from '@/application/map/describe-plot-space';
import { ensurePlotDiagnoses } from '@/application/map/ensure-plot-diagnoses';
import { getActiveMapPackage } from '@/application/map/manage-map-packages';
import { prepareBaseMap } from '@/application/map/prepare-base-map';
import { prepareRegionMap } from '@/application/map/prepare-region-map';
import type { AptitudeClass } from '@/domain/diagnosis/types';
import type { Plot } from '@/domain/farm/types';
import { MAX_CELLS } from '@/domain/geo/grid';
import type { MapPackage } from '@/ports/stores/map-package-store';
import { formatArea } from '@/shared/format';
import { pmtilesFileUri } from '@/shared/pmtiles-uri';
import { CellSheet } from '@/ui/components/map/cell-sheet';
import { FallbackMap } from '@/ui/components/map/fallback-map';
import { MapErrorBoundary } from '@/ui/components/map/map-error-boundary';
import { MapLegend } from '@/ui/components/map/map-legend';
import { PlotMap } from '@/ui/components/map/plot-map';
import { PointList } from '@/ui/components/map/point-list';
import { PlotPicker } from '@/ui/components/plot-picker';
import { Card } from '@/ui/components/ui/card';
import { EmptyState } from '@/ui/components/ui/empty-state';
import { InfoRow } from '@/ui/components/ui/info-row';
import { ListItem } from '@/ui/components/ui/list-item';
import { Notice } from '@/ui/components/ui/notice';
import { StatCard } from '@/ui/components/ui/stat-card';
import { useApp } from '@/ui/providers/app-context';
import { colors, radius, spacing, typography } from '@/ui/theme';

/** Texto cuando la app no pudo completar los diagnósticos que faltaban. */
const AVISO_DIAGNOSTICOS =
  'No se pudieron completar todos los diagnósticos de este lote. El mapa abre con lo que sí se pudo leer.';

/** Texto cuando el paquete de teselas no abre y el mapa cae al croquis. */
const AVISO_TESELAS =
  'El mapa no pudo abrir el paquete de teselas. Se muestra el croquis con las celdas y los puntos medidos.';

/** Texto cuando el mapa incluido no se pudo preparar en el teléfono. */
const AVISO_MAPA_INCLUIDO =
  'No se pudo preparar el mapa incluido en este teléfono. El croquis y los datos del lote siguen disponibles.';

/**
 * Pantalla del lote: encabezado, mapa, resumen, leyenda, alertas y puntos.
 *
 * Antes de dibujar completa los diagnósticos que falten (lo sincronizado y lo
 * importado llegan sin él) y después arma el espacio. Si esa reparación falla,
 * el mapa abre igual y lo avisa: un lote sin diagnóstico sigue teniendo puntos
 * y celdas que mostrar.
 *
 * La pantalla no dictamina: los colores y los textos salen del dominio. El
 * encabezado dice «área medida», no «área del lote»: la malla cubre lo que se
 * midió, no el contorno del lote.
 */
export default function MapScreen() {
  const { stores, thresholds, baseMap } = useApp();
  const router = useRouter();
  const params = useLocalSearchParams<{ plotId?: string }>();
  const plotParam = typeof params.plotId === 'string' ? params.plotId : null;

  const [plots, setPlots] = useState<readonly Plot[]>([]);
  const [farmNames, setFarmNames] = useState<Record<string, string>>({});
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>(null);
  const [space, setSpace] = useState<PlotSpace | null>(null);
  const [baseUri, setBaseUri] = useState<string | null>(null);
  const [regionUri, setRegionUri] = useState<string | null>(null);
  const [detailUri, setDetailUri] = useState<string | null>(null);
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [mapKey, setMapKey] = useState(0);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingPlots, setLoadingPlots] = useState(true);
  const [loadingSpace, setLoadingSpace] = useState(false);

  const loadPlots = useCallback(async (): Promise<void> => {
    setLoadingPlots(true);

    try {
      const [fincas, lotes] = await Promise.all([
        listFarms({ farms: stores.farms }),
        listPlots(null, { farms: stores.farms }),
      ]);

      const nombres: Record<string, string> = {};

      for (const farm of fincas) {
        for (const plot of lotes) {
          if (plot.farmId === farm.id) {
            nombres[plot.id] = farm.name;
          }
        }
      }

      setPlots(lotes);
      setFarmNames(nombres);
      setSelectedPlotId((actual) => {
        if (actual !== null && lotes.some((plot) => plot.id === actual)) {
          return actual;
        }

        if (plotParam !== null && lotes.some((plot) => plot.id === plotParam)) {
          return plotParam;
        }

        return lotes[0]?.id ?? null;
      });
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron leer los lotes');
    } finally {
      setLoadingPlots(false);
    }
  }, [plotParam, stores.farms]);

  useFocusEffect(
    useCallback(() => {
      void loadPlots();
    }, [loadPlots]),
  );

  useEffect(() => {
    if (selectedPlotId === null) {
      return;
    }

    let cancelled = false;
    const plotId = selectedPlotId;

    async function load(): Promise<void> {
      setLoadingSpace(true);
      setWarning(null);
      setSelectedCellId(null);
      setTilesFailed(false);
      setBaseUri(null);
      setRegionUri(null);

      try {
        let aviso: string | null = null;

        try {
          const completados = await ensurePlotDiagnoses(plotId, {
            measurements: stores.measurements,
            diagnoses: stores.diagnoses,
            sessions: stores.sessions,
            farms: stores.farms,
            thresholds,
            clock: { now: () => new Date().toISOString() },
            newId: () =>
              `${plotId}:diagnostico:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`,
          });

          if (completados.failed > 0) {
            aviso = AVISO_DIAGNOSTICOS;
          }
        } catch {
          aviso = AVISO_DIAGNOSTICOS;
        }

        const descrito = await describePlotSpace(plotId, {
          farms: stores.farms,
          measurements: stores.measurements,
          diagnoses: stores.diagnoses,
        });
        const paquete = await paqueteActivo();
        const base = await prepararBaseMapa();
        const region = await prepareRegionMap(baseMap);

        if (!cancelled) {
          setSpace(descrito);
          setBaseUri(base);
          setRegionUri(region);
          setDetailUri(paquete === null ? null : pmtilesFileUri(paquete.path));
          setWarning(aviso ?? (base === null ? AVISO_MAPA_INCLUIDO : null));
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : 'No se pudo preparar el mapa del lote',
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingSpace(false);
        }
      }
    }

    async function paqueteActivo(): Promise<MapPackage | null> {
      const id = await getActiveMapPackage({
        packages: stores.mapPackages,
        settings: stores.settings,
      });

      return id === null ? null : stores.mapPackages.get(id);
    }

    /**
     * El mapa incluido es opcional: si no se puede preparar, el lote abre con
     * el croquis. Nunca se deja el área en blanco (diseño §11.4).
     */
    async function prepararBaseMapa(): Promise<string | null> {
      try {
        return await prepareBaseMap(baseMap);
      } catch {
        return null;
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [selectedPlotId, stores, thresholds, baseMap]);

  const clases = useMemo<readonly AptitudeClass[]>(() => {
    if (space === null) {
      return [];
    }

    const presentes = new Set<AptitudeClass>();

    for (const celda of space.cells) {
      for (const clase of celda.verdict.classes) {
        presentes.add(clase);
      }
    }

    return [...presentes];
  }, [space]);

  const hayDosClases =
    space !== null && space.cells.some((celda) => celda.verdict.classes.length > 1);
  const plot = plots.find((item) => item.id === selectedPlotId) ?? null;

  function abrirDiagnostico(measurementId: string): void {
    router.push({ pathname: '/diagnosis', params: { measurementId } });
  }

  function abrirLote(): void {
    if (selectedPlotId !== null) {
      router.push({ pathname: '/plot-form', params: { id: selectedPlotId } });
    }
  }

  function etiquetaCultivo(clave: string | null): string | null {
    if (clave === null) {
      return null;
    }

    return thresholds.crops[clave]?.label ?? clave;
  }

  function etiquetaUnidad(clave: string | null): string | null {
    if (clave === null) {
      return null;
    }

    return thresholds.cartographicUnits[clave]?.label ?? clave;
  }

  if (loadingPlots) {
    return <Text style={styles.note}>Cargando lotes…</Text>;
  }

  if (plots.length === 0) {
    return (
      <View style={styles.emptyScreen}>
        <EmptyState
          title="Todavía no hay lotes registrados."
          message="Crea una finca y su primer lote para ver acá la malla de lo medido."
          actionLabel="Ir a fincas y lotes"
          onAction={() => router.push('/farms')}
        />
      </View>
    );
  }

  const cultivo = plot === null ? null : etiquetaCultivo(plot.cropPrimary);
  const unidad = plot === null ? null : etiquetaUnidad(plot.cartographicUnit);
  const faltaContexto = plot !== null && (cultivo === null || unidad === null);
  const areaMedida =
    space === null || space.grid === null
      ? 'sin dato'
      : formatArea(space.grid.cellAreaHa * space.cells.length);
  // Cuando el área medida no cabe en 400 celdas de 0,4 ha, la malla sube el
  // tamaño de celda: se dice, para que nadie lea la malla como si fuera la
  // original (diseño §7.2).
  const notaMalla =
    space !== null && space.grid !== null && space.grid.adjusted
      ? `Malla ajustada a celdas de ${formatArea(space.grid.cellAreaHa)} para no pasar de ${MAX_CELLS} celdas.`
      : null;
  // El paquete base se abre como archivo real; el detallado se importa aparte
  // y también se abre desde el almacenamiento de la app.
  const sinTeselas = !loadingSpace && baseUri === null && detailUri === null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <PlotPicker
        plots={plots}
        selectedPlotId={selectedPlotId}
        farmNames={farmNames}
        onSelect={(elegido) => setSelectedPlotId(elegido.id)}
      />

      {plot === null ? null : (
        <Card accent="primary" testID="encabezado-lote">
          <Text style={styles.plotName}>{plot.name}</Text>
          <InfoRow label="Cultivo" value={cultivo ?? 'sin dato'} />
          <InfoRow label="Unidad cartográfica" value={unidad ?? 'sin dato'} />
          <InfoRow label="Área medida" value={areaMedida} emphasis />
          {notaMalla === null ? null : <Text style={styles.headerNote}>{notaMalla}</Text>}

          {faltaContexto ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Completar los datos del lote"
              onPress={abrirLote}
              style={styles.linkButton}
            >
              <Text style={styles.linkText}>Completar lote</Text>
            </Pressable>
          ) : null}
        </Card>
      )}

      {error !== null ? <Notice tone="danger">{error}</Notice> : null}
      {warning !== null ? <Notice tone="warning">{warning}</Notice> : null}

      {space === null ? (
        <Text style={styles.note}>
          {loadingSpace ? 'Preparando el mapa del lote…' : 'El lote todavía no tiene mediciones.'}
        </Text>
      ) : (
        <>
          <View style={styles.mapBlock}>
            {detailUri === null ? (
              <Notice tone="info" title="Mapa incluido">
                <Text style={styles.noticeText}>
                  Mapa con los paquetes incluidos: general y regional. No hay un paquete detallado
                  activo para este lote.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ver paquetes de mapa"
                  onPress={() => router.push('/map-packages')}
                  style={styles.linkButton}
                >
                  <Text style={styles.linkText}>Ver paquetes de mapa</Text>
                </Pressable>
              </Notice>
            ) : null}

            <View style={styles.mapFrame}>
              {tilesFailed || sinTeselas ? (
                <FallbackMap
                  space={space}
                  onSelectCell={setSelectedCellId}
                  onSelectPoint={abrirDiagnostico}
                />
              ) : (
                <MapErrorBoundary
                  fallback={
                    <FallbackMap
                      space={space}
                      onSelectCell={setSelectedCellId}
                      onSelectPoint={abrirDiagnostico}
                    />
                  }
                >
                  <PlotMap
                    key={mapKey}
                    space={space}
                    baseUri={baseUri}
                    regionUri={regionUri}
                    detailUri={detailUri}
                    onSelectCell={setSelectedCellId}
                    onSelectPoint={abrirDiagnostico}
                    onTilesFailed={() => setTilesFailed(true)}
                  />
                </MapErrorBoundary>
              )}
            </View>

            {tilesFailed ? <Notice tone="warning">{AVISO_TESELAS}</Notice> : null}

            <View style={styles.mapFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Encuadrar el mapa en los puntos medidos"
                onPress={() => setMapKey((valor) => valor + 1)}
                style={({ pressed }) => [styles.zoomButton, pressed && styles.zoomPressed]}
              >
                <Text style={styles.zoomText}>Encuadrar</Text>
              </Pressable>
              <Text style={styles.attribution}>Teselas © OpenStreetMap · Protomaps</Text>
            </View>
          </View>

          <View accessible accessibilityLabel={resumenDeConteos(space)} style={styles.stats}>
            <StatCard
              label="Celdas con dato"
              value={String(space.counts.cellsWithData)}
              unit={`de ${space.counts.cells}`}
              tone="primary"
            />
            <StatCard
              label="Celdas sin dato"
              value={String(space.counts.cellsWithoutData)}
              tone="neutral"
            />
            <StatCard
              label="No concluyente"
              value={String(space.counts.cellsInconclusive)}
              tone="warning"
            />
            <StatCard
              label="Puntos"
              value={String(space.counts.points)}
              hint={`${space.counts.withoutPosition} sin posición`}
              tone="accent"
            />
          </View>

          {loadingSpace ? <Text style={styles.note}>Actualizando el mapa…</Text> : null}

          <MapLegend classes={clases} showTwoTone={hayDosClases} />

          {selectedCellId === null ? null : (
            <CellSheet
              space={space}
              cellId={selectedCellId}
              onClose={() => setSelectedCellId(null)}
              onSelectMeasurement={abrirDiagnostico}
            />
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Alertas del motor</Text>

            {space.alerts.length === 0 ? (
              <Text style={styles.sectionEmpty}>Ningún punto tiene alertas del motor.</Text>
            ) : (
              space.alerts.map((alerta) => (
                <AlertRow
                  key={`${alerta.code}|${alerta.severity}`}
                  count={alerta.count}
                  message={alerta.message}
                  measurementId={alerta.firstMeasurementId}
                  onOpen={abrirDiagnostico}
                />
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Avisos de calidad del registro</Text>

            {space.recordAlerts.length === 0 ? (
              <Text style={styles.sectionEmpty}>No hay avisos de registro.</Text>
            ) : (
              space.recordAlerts.map((aviso) => (
                <AlertRow
                  key={aviso.code}
                  count={aviso.count}
                  message={aviso.message}
                  measurementId={aviso.firstMeasurementId}
                  onOpen={abrirDiagnostico}
                />
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Puntos documentados</Text>
            <PointList space={space} onSelectMeasurement={abrirDiagnostico} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

function AlertRow({
  count,
  message,
  measurementId,
  onOpen,
}: {
  count: number;
  message: string;
  measurementId: string | null;
  onOpen: (measurementId: string) => void;
}) {
  const abrir = measurementId === null ? undefined : () => onOpen(measurementId);

  return (
    <ListItem
      title={message}
      leading={<Text style={styles.alertCount}>{count}</Text>}
      onPress={abrir}
      accessibilityLabel={message}
    />
  );
}

/** Conteo de la pantalla: celdas, puntos y puntos sin posición. No es un veredicto. */
function resumenDeConteos(space: PlotSpace): string {
  const { counts } = space;
  const celdas = counts.cells === 1 ? '1 celda' : `${counts.cells} celdas`;
  const puntos = counts.points === 1 ? '1 punto' : `${counts.points} puntos`;

  return `${celdas}: ${counts.cellsWithData} con dato, ${counts.cellsWithoutData} sin dato, ${counts.cellsInconclusive} no concluyente · ${puntos} · ${counts.withoutPosition} sin posición`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  plotName: {
    ...typography.title,
    color: colors.primary,
  },
  headerNote: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
  mapBlock: {
    gap: spacing.sm,
  },
  mapFrame: {
    minHeight: 260,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  noticeText: {
    ...typography.caption,
    color: colors.text,
  },
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  zoomButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  zoomPressed: {
    backgroundColor: colors.primarySoft,
  },
  zoomText: {
    ...typography.label,
    color: colors.primary,
  },
  attribution: {
    flexShrink: 1,
    ...typography.caption,
    fontSize: 12,
    textAlign: 'right',
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.primary,
  },
  sectionEmpty: {
    ...typography.body,
    color: colors.textMuted,
  },
  alertCount: {
    minWidth: 20,
    ...typography.label,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  note: {
    padding: spacing.lg,
    ...typography.body,
    color: colors.textMuted,
  },
  linkButton: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    ...typography.label,
    color: colors.primary,
  },
  emptyScreen: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
