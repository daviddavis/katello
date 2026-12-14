import React from 'react';
import { renderWithRedux, fireEvent, patientlyWaitFor } from 'react-testing-lib-wrapper';
import { nockInstance } from '../../test-utils/nockWrapper';
import ActivationKeysSearch from './index';

describe('ActivationKeysSearch', () => {
  let orgSelect;
  let parameters;
  let activationKeysScope;

  beforeEach(() => {
    orgSelect = document.createElement('select');
    orgSelect.id = 'hostgroup_organization_ids';
    const option = document.createElement('option');
    option.value = '1';
    option.selected = true;
    orgSelect.appendChild(option);
    document.body.appendChild(orgSelect);

    // Emulate the Rails-rendered parameter fields and legacy Add Parameter handler.
    parameters = document.createElement('div');
    parameters.id = 'parameters';
    parameters.innerHTML = `
      <button type="button" class="btn-primary" direction="prepend">Add Parameter</button>
      <table id="global_parameters_table"><tbody></tbody></table>
    `;
    parameters.querySelector('button').addEventListener('click', () => {
      const tbody = parameters.querySelector('tbody');
      const prefix = `hostgroup[group_parameters_attributes][${tbody.children.length}]`;
      const row = document.createElement('tr');
      row.className = 'fields';
      row.innerHTML = `
        <td><input type="text" name="${prefix}[name]"></td>
        <td><textarea name="${prefix}[value]"></textarea></td>
        <td>
          <input type="hidden" name="${prefix}[hidden_value]" value="0">
          <input type="hidden" name="${prefix}[_destroy]" value="false">
        </td>
      `;
      tbody.prepend(row);
    });
    document.body.appendChild(parameters);

    activationKeysScope = nockInstance
      .get('/katello/api/v2/activation_keys')
      .query({ organization_id: '1', full_result: 'true' })
      .reply(200, {
        results: [
          { id: 1, name: 'key-one' },
          { id: 2, name: 'key-two' },
        ],
      });
  });

  afterEach(() => {
    orgSelect.remove();
    parameters.remove();
    activationKeysScope.done();
  });

  it('renders without crashing', async () => {
    const { getByText, getByRole } = renderWithRedux(<ActivationKeysSearch />, {});
    expect(getByText('Activation Key information')).toBeInTheDocument();
    await patientlyWaitFor(() => expect(getByRole('button', { name: 'Options menu' })).toBeEnabled());
  });

  it('stores multiple activation keys in a single new hostgroup parameter', async () => {
    const { getByRole, findByRole } = renderWithRedux(<ActivationKeysSearch />, {});
    const toggle = getByRole('button', { name: 'Options menu' });
    await patientlyWaitFor(() => expect(toggle).toBeEnabled());
    expect(parameters.querySelectorAll('.fields')).toHaveLength(0);

    fireEvent.click(toggle);
    fireEvent.click(await findByRole('option', { name: 'key-one' }));
    expect(parameters.querySelectorAll('.fields')).toHaveLength(1);
    expect(parameters.querySelector('textarea')).toHaveValue('key-one');

    fireEvent.click(toggle);
    fireEvent.click(await findByRole('option', { name: 'key-two' }));
    expect(parameters.querySelectorAll('.fields')).toHaveLength(1);
    expect(parameters.querySelector('input[name$="[name]"]')).toHaveValue('kt_activation_keys');
    expect(parameters.querySelector('textarea')).toHaveValue('key-one,key-two');
    expect(parameters.querySelector('input[name$="[_destroy]"]')).toHaveValue('0');
  });
});
