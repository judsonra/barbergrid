/** Configuração de produção: URLs servidas pelo Traefik nos domínios públicos. */
export const environment = {
  production: true,
  apiBaseUrl: '/api/v1',
  keycloak: {
    url: '/auth',
    realm: 'barbershop',
    clientId: 'barbershop-web',
  },
};
