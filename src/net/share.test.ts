import { describe, expect, it } from 'vitest';
import { parseAddress } from './share';

describe('endereço da sala (troca de anfitrião)', () => {
  it('entende ip:porta, só ip e o endereço do modo de teste', () => {
    expect(parseAddress('192.168.0.15:47621')).toEqual({ host: '192.168.0.15', port: 47621 });
    expect(parseAddress('192.168.1.7')).toEqual({ host: '192.168.1.7', port: 0 });
    expect(parseAddress('dev-abc123')).toEqual({ host: 'dev-abc123', port: 0 });
    expect(parseAddress('oi')).toBeNull();
  });
});
