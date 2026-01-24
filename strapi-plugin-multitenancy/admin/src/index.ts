import TenantSelector from "./components/TenantSelector";
import permissions from "./permissions";
import pluginPkg from "../../package.json";
import { PLUGIN_ID } from "./pluginId";
import Initializer from "./components/Initializer";

const name = pluginPkg.strapi.name;

const prefixPluginTranslations = (trad: any, pluginId: string) => {
  if (!pluginId) {
    return trad;
  }

  return Object.keys(trad).reduce((acc: any, current) => {
    acc[`${pluginId}.${current}`] = trad[current];
    return acc;
  }, {});
};

export default {
  register(app: any) {
    app.registerPlugin({
      id: PLUGIN_ID,
      initializer: Initializer,
      isReady: false,
      name,
    });

    app.addMenuLink({
      to: `/plugins/${PLUGIN_ID}/empty`,
      icon: TenantSelector,
      intlLabel: {
        id: `${PLUGIN_ID}.plugin.empty`,
        defaultMessage: " ",
      },
      Component: async () => {
        const component = await import(
          /* webpackChunkName: "my-plugin" */ "./pages/App"
        );

        return component.default;
      },
      permissions: permissions.main,
    });
  },

  bootstrap(app: any) { },
  async registerTrads({ locales }: { locales: string[] }) {
    const importedTrads = await Promise.all(
      locales.map((locale) => {
        return import(
          /* webpackChunkName: "translation-[request]" */ `./translations/${locale}.json`
        )
          .then(({ default: data }) => {
            return {
              data: prefixPluginTranslations(data, PLUGIN_ID),
              locale,
            };
          })
          .catch(() => {
            return {
              data: {},
              locale,
            };
          });
      })
    );

    return Promise.resolve(importedTrads);
  },
};
