import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { parseThresholdSet } from '@/domain/diagnosis/threshold-set';
import type { AppServices } from '@/ui/providers/app-context';
import { AppContext } from '@/ui/providers/app-context';

import SettingsScreen from '../../../app/settings';
import { fakeBaseMap } from '../../helpers/base-map';
import rawSet from '../../../assets/thresholds/2026.11-v1.json';
import { makeInMemorySettingsStore } from '../../helpers/in-memory-diagnosis-stores';
import { makeInMemoryMapPackageFiles } from '../../helpers/in-memory-map-package-files';
import { makeInMemoryMapPackageStore } from '../../helpers/in-memory-map-package-store';
import { makeInMemoryUserDataStore } from '../../helpers/in-memory-user-data-store';
import { makeFakeUpdateService } from '../../helpers/update-service';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (callback: () => void) => {
    const React = jest.requireActual<typeof import('react')>('react');

    return React.useEffect(callback, [callback]);
  },
}));

const thresholds = parseThresholdSet(rawSet);

function makeServices(updates = makeFakeUpdateService()) {
  const settings = makeInMemorySettingsStore();
  const packages = makeInMemoryMapPackageStore();
  const userData = makeInMemoryUserDataStore({
    farms: 1,
    plots: 2,
    measurements: 3,
    mapPackages: 1,
  });
  const files = makeInMemoryMapPackageFiles({
    existingPaths: ['file:///maps/pkg-1.pmtiles'],
  });

  const services: AppServices = {
    stores: {
      settings: settings.settings,
      mapPackages: packages.packages,
      userData,
    } as unknown as AppServices['stores'],
    uow: {} as unknown as AppServices['uow'],
    gateway: {} as unknown as AppServices['gateway'],
    sync: {} as unknown as AppServices['sync'],
    mapFiles: files.files,
    baseMap: fakeBaseMap,
    deviceId: 'stick-01',
    thresholds,
    updates,
  };

  return { services, userData, files, updates };
}

describe('pantalla de ajustes', () => {
  it('pide confirmación y borra todos los datos desde la app', async () => {
    const { services, userData } = makeServices();
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    await fireEvent.press(pantalla.getByText('Borrar todos mis datos'));

    expect(pantalla.getByText('¿Borrar todos sus datos?')).toBeTruthy();

    await fireEvent.press(pantalla.getByText('Sí, borrar todo'));

    await waitFor(() => expect(userData.calls).toBe(1));
    expect(
      pantalla.getByText(
        'Se borraron 3 mediciones, 2 lotes, 1 finca. También se borraron 1 paquete de mapa importado.',
      ),
    ).toBeTruthy();
    expect(pantalla.queryByText('¿Borrar todos sus datos?')).toBeNull();
  });

  it('cancelar no borra nada', async () => {
    const { services, userData } = makeServices();
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    await fireEvent.press(pantalla.getByText('Borrar todos mis datos'));
    await fireEvent.press(pantalla.getByText('Cancelar'));

    expect(userData.calls).toBe(0);
    expect(pantalla.getByText('Borrar todos mis datos')).toBeTruthy();
  });

  it('avisa cuando ya corre la última versión publicada', async () => {
    const updates = makeFakeUpdateService({}, 'none');
    const { services } = makeServices(updates);
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    await fireEvent.press(pantalla.getByText('Buscar actualización'));

    await waitFor(() =>
      expect(pantalla.getByText('Ya tenés la última versión publicada.')).toBeTruthy(),
    );
    expect(pantalla.queryByText('Aplicar y reiniciar')).toBeNull();
  });

  it('descarga la actualización y la aplica al reiniciar', async () => {
    const updates = makeFakeUpdateService({}, 'downloaded');
    const { services } = makeServices(updates);
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    await fireEvent.press(pantalla.getByText('Buscar actualización'));

    await waitFor(() =>
      expect(
        pantalla.getByText('Actualización descargada. Se aplica al reiniciar la app.'),
      ).toBeTruthy(),
    );

    await fireEvent.press(pantalla.getByText('Aplicar y reiniciar'));

    await waitFor(() => expect(updates.applied).toBe(1));
  });

  it('muestra el origen de la versión que está corriendo', async () => {
    const updates = makeFakeUpdateService({ kind: 'embedded', updateId: null });
    const { services } = makeServices(updates);
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    expect(pantalla.getByText('Incluida en la instalación')).toBeTruthy();
  });

  it('no deja buscar actualizaciones en desarrollo', async () => {
    const updates = makeFakeUpdateService({ enabled: false, kind: 'development' });
    const { services } = makeServices(updates);
    const pantalla = await render(
      <AppContext.Provider value={{ services, error: null }}>
        <SettingsScreen />
      </AppContext.Provider>,
    );

    expect(pantalla.getByText('Desarrollo: sin actualizaciones')).toBeTruthy();
    expect(
      pantalla.getByRole('button', { name: 'Buscar actualización' }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
  });
});
