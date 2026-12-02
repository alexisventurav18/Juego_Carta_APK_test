import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { serverErrorMessage } from '../src/lib/functionsError';

describe('serverErrorMessage (errores de Supabase Functions)', () => {
  it('devuelve el error del cuerpo { error } de la Edge Function', async () => {
    const error = {
      message: 'Edge Function returned a non-2xx status code',
      context: { json: async () => ({ error: 'Esta sala ya no existe.' }) },
    };
    assert.equal(await serverErrorMessage(error), 'Esta sala ya no existe.');
  });

  it('devuelve null con el mensaje genérico de estado HTTP y sin cuerpo útil', async () => {
    const error = {
      message: 'Edge Function returned a non-2xx status code',
      context: {
        json: async () => {
          throw new Error('sin cuerpo');
        },
        text: async () => '',
      },
    };
    assert.equal(await serverErrorMessage(error), null);
  });

  it('devuelve null en fallos de red', async () => {
    assert.equal(await serverErrorMessage(new Error('Failed to fetch')), null);
    assert.equal(await serverErrorMessage(new Error('Failed to send a request to the Edge Function')), null);
  });

  it('conserva otros mensajes de error del servidor', async () => {
    assert.equal(await serverErrorMessage(new Error('La sala está llena.')), 'La sala está llena.');
  });

  it('devuelve null sin error', async () => {
    assert.equal(await serverErrorMessage(null), null);
    assert.equal(await serverErrorMessage(undefined), null);
    assert.equal(await serverErrorMessage('texto'), null);
  });
});
