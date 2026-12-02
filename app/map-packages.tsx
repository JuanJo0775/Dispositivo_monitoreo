import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from 'expo-router';

import {
  deleteMapPackage,
  getActiveMapPackage,
  importMapPackage,
  listMapPackages,
  setActiveMapPackage,
} from '@/application/map/manage-map-packages';
import type { MapPackage } from '@/ports/stores/map-package-store';
import { formatBytes } from '@/shared/format';
import { BASE_ARCHIVE_NAME, REGION_ARCHIVE_NAME } from '@/shared/pmtiles-uri';
import { PrimaryButton } from '@/ui/components/primary-button';
import { Badge } from '@/ui/components/ui/badge';
import { Card } from '@/ui/components/ui/card';
import { EmptyState } from '@/ui/components/ui/empty-state';
import { Notice } from '@/ui/components/ui/notice';
import { SectionHeader } from '@/ui/components/ui/section-header';
import { SkeletonList } from '@/ui/components/ui/skeleton';
import { useApp } from '@/ui/providers/app-context';
import { colors, radius, spacing, typography } from '@/ui/theme';

/**
 * Paquetes de mapa offline.
 *
 * Los paquetes incluidos siempre están; los detallados se importan como archivo
 * `.pmtiles` desde el teléfono y se copian al almacenamiento privado de la app.
 * Importar uno lo deja activo, porque es lo que la persona acaba de elegir.
 *
 * La pantalla no descarga nada: el archivo lo entrega el selector del sistema y
 * todo lo demás ocurre en el teléfono.
 */
export default function MapPackagesScreen() {
  const { stores, mapFiles } = useApp();

  const deps = useMemo(
    () => ({
      packages: stores.mapPackages,
      settings: stores.settings,
      files: mapFiles,
      clock: () => new Date().toISOString(),
      newId: () => `paquete-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    }),
    [mapFiles, stores.mapPackages, stores.settings],
  );

  const [packages, setPackages] = useState<readonly MapPackage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async (): Promise<void> => {
    try {
      const [lista, activo] = await Promise.all([
        listMapPackages(deps),
        getActiveMapPackage({ packages: deps.packages, settings: deps.settings }),
      ]);

      setPackages(lista);
      setActiveId(activo);
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'No se pudieron leer los paquetes de mapa',
      );
    } finally {
      setLoading(false);
    }
  }, [deps]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  async function handleImport(): Promise<void> {
    setError(null);
    setMessage(null);

    try {
      const resultado = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (resultado.canceled) {
        return;
      }

      const asset = resultado.assets[0];

      if (asset === undefined) {
        setError('No se recibió el archivo elegido.');
        return;
      }

      const paquete = await importMapPackage({ uri: asset.uri, fileName: asset.name }, deps);

      // Importar es elegir: el paquete recién copiado queda activo aunque
      // hubiera otro. La persona puede volver al anterior o al incluido.
      await setActiveMapPackage(paquete.id, deps);
      await reload();
      setMessage(`Se importó ${paquete.fileName} y quedó activo.`);
    } catch (importError) {
      setError(
        importError instanceof Error ? importError.message : 'No se pudo importar el paquete.',
      );
    }
  }

  function confirmarBorrado(paquete: MapPackage): void {
    Alert.alert(
      'Borrar paquete',
      `¿Borrar ${paquete.fileName}? Si estaba activo, el mapa vuelve al paquete incluido.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: () => {
            void borrar(paquete.id);
          },
        },
      ],
    );
  }

  async function borrar(id: string): Promise<void> {
    setError(null);
    setMessage(null);

    try {
      await deleteMapPackage(id, deps);
      await reload();
      setMessage('Paquete borrado.');
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : 'No se pudo borrar el paquete.',
      );
    }
  }

  async function activar(id: string | null): Promise<void> {
    setError(null);
    setMessage(null);

    try {
      await setActiveMapPackage(id, deps);
      await reload();
    } catch (activateError) {
      setError(
        activateError instanceof Error
          ? activateError.message
          : 'No se pudo cambiar el paquete activo.',
      );
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.intro}>
        Los paquetes de mapa son archivos del teléfono: la app no descarga nada y todo funciona sin
        internet. Los dos incluidos cubren el país y la zona piloto; uno importado se dibuja encima
        para la zona que interesa.
      </Text>

      {error !== null ? <Notice tone="danger">{error}</Notice> : null}
      {message !== null ? <Notice tone="success">{message}</Notice> : null}

      <PrimaryButton label="Importar paquete .pmtiles" onPress={() => void handleImport()} />

      <View>
        <SectionHeader title="Paquetes incluidos" detail="Viajan con la app." />

        <Card accent="primary" testID="paquete-incluido" style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Paquete incluido</Text>
            {activeId === null ? <Badge label="En uso" tone="success" /> : null}
          </View>
          <Text style={styles.cardDetail}>{BASE_ARCHIVE_NAME} · cobertura general del país</Text>
          <Text style={styles.cardDetail}>
            {REGION_ARCHIVE_NAME} · zona piloto con caminos y construcciones
          </Text>

          {activeId === null ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Usar solo el paquete incluido"
              onPress={() => void activar(null)}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Text style={styles.actionText}>Usar solo el incluido</Text>
            </Pressable>
          )}
        </Card>
      </View>

      <View>
        <SectionHeader
          title="Paquetes importados"
          detail="Se copian al teléfono y quedan activos al importarlos."
        />

        {loading ? (
          <SkeletonList rows={2} />
        ) : packages.length === 0 ? (
          <EmptyState
            title="Todavía no hay paquetes importados."
            message="Importá un archivo .pmtiles de la zona que quieras ver con más detalle."
          />
        ) : (
          <View style={styles.list}>
            {packages.map((paquete) => (
              <Card key={paquete.id} testID={`paquete-${paquete.id}`} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{paquete.fileName}</Text>
                  {paquete.id === activeId ? <Badge label="Activo" tone="success" /> : null}
                </View>
                <Text style={styles.cardDetail}>{formatBytes(paquete.sizeBytes)}</Text>

                <View style={styles.actions}>
                  {paquete.id === activeId ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Activar ${paquete.fileName}`}
                      onPress={() => void activar(paquete.id)}
                      style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
                    >
                      <Text style={styles.actionText}>Activar</Text>
                    </Pressable>
                  )}

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Borrar ${paquete.fileName}`}
                    onPress={() => confirmarBorrado(paquete)}
                    style={({ pressed }) => [
                      styles.action,
                      styles.actionDanger,
                      pressed && styles.actionPressed,
                    ]}
                  >
                    <Text style={[styles.actionText, styles.actionDangerText]}>Borrar</Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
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
  intro: {
    ...typography.caption,
  },
  card: {
    marginTop: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cardTitle: {
    ...typography.label,
    flexShrink: 1,
    color: colors.text,
  },
  cardDetail: {
    ...typography.caption,
  },
  list: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  action: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  actionDanger: {
    borderColor: colors.danger,
  },
  actionPressed: {
    backgroundColor: colors.primarySoft,
  },
  actionText: {
    ...typography.label,
    color: colors.primary,
  },
  actionDangerText: {
    color: colors.danger,
  },
});
