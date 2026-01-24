import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  index(ctx: any) {
    ctx.body = (strapi
      .plugin('multitenancy')
      .service('myService') as any)
      .getWelcomeMessage();
  },
});
