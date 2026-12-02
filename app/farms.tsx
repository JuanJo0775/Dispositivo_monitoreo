import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { listFarms, listPlots } from '@/application/farm/list-farms';
import type { Farm, Plot } from '@/domain/farm/types';
import { PrimaryButton } from '@/ui/components/primary-button';
import { Card } from '@/ui/components/ui/card';
import { EmptyState } from '@/ui/components/ui/empty-state';
import { Notice } from '@/ui/components/ui/notice';
import { SkeletonList } from '@/ui/components/ui/skeleton';
import { useApp } from '@/ui/providers/app-context';
import { colors, radius, spacing, typography } from '@/ui/theme';

export default function FarmsScreen() {
  const { stores, thresholds } = useApp();
  const router = useRouter();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [plotsByFarm, setPlotsByFarm] = useState<Record<string, Plot[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setLoading(true);

    try {
      const listaFincas = await listFarms({ farms: stores.farms });
      const lotesPorFinca: Record<string, Plot[]> = {};

      for (const farm of listaFincas) {
        lotesPorFinca[farm.id] = await listPlots(farm.id, { farms: stores.farms });
      }

      setFarms(listaFincas);
      setPlotsByFarm(lotesPorFinca);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudieron leer las fincas');
    } finally {
      setLoading(false);
    }
  }, [stores]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function etiquetaCultivo(plot: Plot): string {
    if (plot.cropPrimary === null) {
      return 'sin dato';
    }

    return thresholds.crops[plot.cropPrimary]?.label ?? plot.cropPrimary;
  }

  function abrirSesion(plot: Plot): void {
    router.push({ pathname: '/session', params: { plotId: plot.id } });
  }

  function abrirLote(plot: Plot): void {
    router.push({ pathname: '/plot-form', params: { id: plot.id } });
  }

  function abrirMapa(plot: Plot): void {
    router.push({ pathname: '/map', params: { plotId: plot.id } });
  }

  function abrirFinca(farm: Farm): void {
    router.push({ pathname: '/farm-form', params: { id: farm.id } });
  }

  function crearLote(farm: Farm): void {
    router.push({ pathname: '/plot-form', params: { farmId: farm.id } });
  }

  function crearFinca(): void {
    router.push('/farm-form');
  }

  return (
    <View style={styles.container}>
      <View style={styles.actions}>
        <PrimaryButton label="Crear finca" onPress={crearFinca} />
      </View>

      {error !== null ? (
        <View style={styles.noticeWrap}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.noticeWrap}>
          <SkeletonList rows={2} />
        </View>
      ) : null}

      {!loading && farms.length === 0 ? (
        <EmptyState
          title="Todavía no hay fincas registradas."
          message="Crea la primera finca y después agrega sus lotes para poder medir."
          actionLabel="Crear la primera finca"
          onAction={crearFinca}
        />
      ) : (
        <FlatList
          data={farms}
          keyExtractor={(farm) => farm.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: farm }) => {
            const plots = plotsByFarm[farm.id] ?? [];

            return (
              <Card accent="primary" style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.farmName}>{farm.name}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Editar la finca ${farm.name}`}
                    onPress={() => abrirFinca(farm)}
                    style={styles.link}
                  >
                    <Text style={styles.linkText}>Editar</Text>
                  </Pressable>
                </View>

                {plots.length === 0 ? (
                  <Text style={styles.emptyPlots}>Esta finca todavía no tiene lotes.</Text>
                ) : (
                  <View style={styles.plots}>
                    {plots.map((plot) => (
                      <View key={plot.id} style={styles.plotRow}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Medir en el lote ${plot.name}`}
                          onPress={() => abrirSesion(plot)}
                          style={({ pressed }) => [styles.plotMain, pressed && styles.pressed]}
                        >
                          <Text style={styles.plotName}>{plot.name}</Text>
                          <Text style={styles.plotDetail}>
                            {etiquetaCultivo(plot)}
                            {plot.depthCm === null ? '' : ` · ${plot.depthCm} cm`}
                          </Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Ver el mapa del lote ${plot.name}`}
                          onPress={() => abrirMapa(plot)}
                          style={styles.link}
                        >
                          <Text style={styles.linkText}>Mapa</Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Editar el lote ${plot.name}`}
                          onPress={() => abrirLote(plot)}
                          style={styles.link}
                        >
                          <Text style={styles.linkText}>Editar</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                <PrimaryButton
                  label="Agregar lote"
                  variant="secondary"
                  onPress={() => crearLote(farm)}
                />
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  actions: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  noticeWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    marginBottom: spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  farmName: {
    flexShrink: 1,
    ...typography.title,
    color: colors.primary,
  },
  plots: {
    gap: spacing.sm,
  },
  plotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingRight: spacing.md,
    backgroundColor: colors.surface,
  },
  plotMain: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  plotName: {
    ...typography.label,
    color: colors.text,
  },
  plotDetail: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
  },
  link: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    ...typography.label,
    color: colors.primary,
  },
  emptyPlots: {
    ...typography.body,
    color: colors.textMuted,
  },
});
