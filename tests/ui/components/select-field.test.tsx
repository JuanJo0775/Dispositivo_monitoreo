import { fireEvent, render } from '@testing-library/react-native';

import { SelectField } from '@/ui/components/ui/select-field';

const opciones = [
  { value: 'cafe', label: 'Café' },
  { value: 'cana', label: 'Caña' },
  { value: 'platano', label: 'Plátano' },
];

describe('SelectField', () => {
  it('muestra el texto de espera cuando no hay elección', async () => {
    const { getByText } = await render(
      <SelectField
        label="Cultivo principal"
        value={null}
        options={opciones}
        onChange={jest.fn()}
        placeholder="Elegí el cultivo"
      />,
    );

    expect(getByText('Elegí el cultivo')).toBeTruthy();
  });

  it('muestra la opción elegida', async () => {
    const { getByText } = await render(
      <SelectField
        label="Cultivo principal"
        value="cafe"
        options={opciones}
        onChange={jest.fn()}
      />,
    );

    expect(getByText('Café')).toBeTruthy();
  });

  it('abre la hoja, elige una opción y la cierra', async () => {
    const onChange = jest.fn();
    const pantalla = await render(
      <SelectField label="Cultivo principal" value="cafe" options={opciones} onChange={onChange} />,
    );

    await fireEvent.press(pantalla.getByLabelText('Cultivo principal'));

    expect(pantalla.getByText('Caña')).toBeTruthy();
    expect(pantalla.getByText('Plátano')).toBeTruthy();

    await fireEvent.press(pantalla.getByLabelText('Caña'));

    expect(onChange).toHaveBeenCalledWith('cana');
    expect(pantalla.queryByText('Plátano')).toBeNull();
  });

  it('marca la opción elegida dentro de la hoja', async () => {
    const pantalla = await render(
      <SelectField
        label="Cultivo principal"
        value="cafe"
        options={opciones}
        onChange={jest.fn()}
      />,
    );

    await fireEvent.press(pantalla.getByLabelText('Cultivo principal'));

    expect(pantalla.getByLabelText('Café').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(pantalla.getByLabelText('Caña').props.accessibilityState).toMatchObject({
      selected: false,
    });
  });

  it('no abre la hoja cuando está deshabilitado', async () => {
    const pantalla = await render(
      <SelectField
        label="Cultivo principal"
        value={null}
        options={opciones}
        onChange={jest.fn()}
        disabled
      />,
    );

    await fireEvent.press(pantalla.getByLabelText('Cultivo principal'));

    expect(pantalla.queryByText('Caña')).toBeNull();
  });
});
