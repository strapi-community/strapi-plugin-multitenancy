import type { Core } from '@strapi/strapi';

export default async ({ strapi }: { strapi: Core.Strapi }) => {
  async function removeNoneTenantIds(tenant_id: string | null, data: any, target: string) {
    const newData: any[] = [];
    if (data === undefined) {
      return;
    }
    if (typeof data === "number") {
      const record: any = await (strapi.db as any).entityManager
        .getRepository(target)
        .findOne({
          where: { id: data },
          select: ["tenant_id"],
        });
      if (record && record.tenant_id === tenant_id) {
        return data;
      }
    }
    if (Array.isArray(data)) {
      for (const relation of data) {
        if (typeof relation === "number") {
          const record: any = await (strapi.db as any).entityManager
            .getRepository(target)
            .findOne({
              where: { id: relation },
              select: ["tenant_id"],
            });
          if (record && record.tenant_id === tenant_id) {
            newData.push(relation);
          }
        } else if (typeof relation === "object" && relation !== null) {
          const record: any = await (strapi.db as any).entityManager
            .getRepository(target)
            .findOne({
              where: { id: relation.id },
              select: ["tenant_id"],
            });
          if (record && record.tenant_id === tenant_id) {
            newData.push(relation);
          }
        }
      }
    }
    return newData;
  }

  async function protectRelations(tenant_id: string | null, data: any, target: string) {
    if (typeof data === "number") {
      return await removeNoneTenantIds(tenant_id, data, target);
    }
    if (Array.isArray(data) === true) {
      return await removeNoneTenantIds(tenant_id, data, target);
    }
    const newData: any = {};
    if (data?.connect !== undefined) {
      newData.connect = await removeNoneTenantIds(
        tenant_id,
        data.connect,
        target
      );
    }
    if (data?.set !== undefined) {
      newData.set = await removeNoneTenantIds(tenant_id, data.set, target);
    }
    return newData;
  }

  async function checkComponents(tenant_id: string | null, data: any, componentId: string, components: any) {
    const component = components[componentId];
    if (!component || !data) return;

    for (const [key, value] of Object.entries(data)) {
      if (component.attributes[key] === undefined) {
        continue;
      }
      if (component.attributes[key].type === "component") {
        await checkComponents(
          tenant_id,
          value,
          component.attributes[key].component,
          components
        );
      }
      if (component.attributes[key].type === "dynamiczone") {
        if (Array.isArray(value)) {
          for (const componentData of value) {
            await checkComponents(
              tenant_id,
              componentData,
              (componentData as any).__component,
              components
            );
          }
        }
      }
      if (component.attributes[key].type === "relation") {
        data[key] = await protectRelations(
          tenant_id,
          value,
          component.attributes[key].target
        );
      }
    }
  }

  async function removeDataForWrongTenant(uid: string, tenant_id: string | null, data: any) {
    const contentTypes = strapi.contentTypes; // Replaced deprecated strapi.container usage
    const components = strapi.components;
    const contentType = contentTypes[uid];
    const fullCTX = strapi.requestContext.get();
    if (contentType === undefined && strapi.get("models").get().find((model: any) => model.uid === uid) === undefined) return;
    if (
      data === undefined ||
      uid === "strapi::core-store" ||
      (fullCTX as any)?.state?.route?.config?.bypassTenant === true ||
      (fullCTX as any)?.state?.bypassTenant === true ||
      ((fullCTX as any)?.state?.route?.method === "POST" &&
        (fullCTX as any)?.state?.route?.path === "/login") ||
      (fullCTX as any)?.state?.user === undefined
    ) {
      return;
    }
    for (const [key, value] of Object.entries(data)) {
      if (contentType.attributes[key] === undefined) {
        continue;
      }
      if (contentType.attributes[key].type === "component") {
        await checkComponents(
          tenant_id,
          value,
          (contentType.attributes[key] as any).component,
          components
        );
      }
      if (contentType.attributes[key].type === "dynamiczone") {
        if (Array.isArray(value)) {
          for (const componentData of value) {
            await checkComponents(
              tenant_id,
              componentData,
              (componentData as any).__component,
              components
            );
          }
        }
      }
      if (contentType.attributes[key].type === "relation") {
        data[key] = await protectRelations(
          tenant_id,
          value,
          (contentType.attributes[key] as any).target
        );
      }
    }
  }

  async function getTenant() {
    const fullCTX = strapi.requestContext.get();
      if (
      fullCTX?.state?.tenantId !== undefined
      ){
        return fullCTX?.state?.tenantId
      }
    if (
      fullCTX?.state?.auth?.strategy === "api-token" &&
      fullCTX?.state?.auth?.credentials?.tenant_id === undefined
    ) {
      const token: any = await strapi.db.query("admin::api-token").findOne({
        select: ["tenant_id"],
        where: { id: fullCTX.state.auth.credentials.id },
      });
      fullCTX.state.auth.credentials.tenant_id = token.tenant_id;
      return token.tenant_id;
    }
    if (fullCTX?.state?.auth?.credentials?.tenant_id == undefined) {
      return null;
    }
    return fullCTX?.state?.auth?.credentials?.tenant_id;
  }

  async function wrapParams(params: any = {}, ctx: any) {
    const fullCTX = strapi.requestContext.get();
    if (
      ctx.uid === "strapi::core-store" ||
      //ctx.uid === "admin::permission" ||
      (fullCTX as any)?.state?.route?.config?.bypassTenant === true ||
      (fullCTX as any)?.state?.bypassTenant === true ||
      ((fullCTX as any)?.state?.route?.method === "POST" &&
        (fullCTX as any)?.state?.route?.path === "/login") ||
      (fullCTX as any)?.state?.user === undefined
    ) {
      return params;
    }
    if (params.where === undefined) {
      params.where = {};
    }

    let customFilter = {};
    const tenantId = await getTenant();
    if (tenantId === undefined || tenantId === null) {
      customFilter = {
        tenant_id: { $null: true },
      };
    } else {
      customFilter = {
        tenant_id: tenantId,
      };
    }
    if (params.data && tenantId) {
      params.data.tenant_id = tenantId;
    }
    return {
      ...params,
      where: {
        $and: [params.where, customFilter],
      },
    };
  }

  let saver: any = {};
  const originalQuery = strapi.db.query;

  strapi.db.query = (uid: string) => {
    if (saver[uid] !== undefined) {
      return saver[uid];
    }
    
    const result = (strapi.db as any).entityManager.getRepository(uid);
    saver[uid] = result;

    const originalFindMany = result.findMany;
    result.findMany = async function (params: any) {
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "findMany",
      });
      return originalFindMany.call(this, wrappedParams);
    };

    const originalFindPage = result.findPage;
    result.findPage = async function (params: any) {
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "findPage",
      });
      return originalFindPage.call(this, wrappedParams);
    };

    const originalFindOne = result.findOne;
    result.findOne = async function (params: any) {
      const fullCTX = strapi.requestContext.get();
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "findOne",
      });
      
      if (
        uid === "strapi::core-store" ||
        (fullCTX as any)?.state?.route?.config?.bypassTenant === true ||
        (fullCTX as any)?.state?.bypassTenant === true ||
        ((fullCTX as any)?.state?.route?.method === "POST" &&
          (fullCTX as any)?.state?.route?.path === "/login") ||
        (fullCTX as any)?.state?.user === undefined
      ) {
        return await originalFindOne.call(this, wrappedParams);
      }
      
      const tenantId = await getTenant();
      let condition = {};
      if (tenantId !== undefined) {
        condition = {
          tenant_id: tenantId,
        };
      }
      
      const findResult = await this.findMany({
        where: { $and: [wrappedParams.where, condition] },
        select: [],
      });
      
      if (findResult.length === 0) {
        return;
      }
      return originalFindOne.call(this, wrappedParams);
    };

    const originalCreate = result.create;
    result.create = async function (params: any) {
      const wrappedParams = await wrapParams(params, { uid, action: "create" });
      await removeDataForWrongTenant(uid, await getTenant(), params?.data);

      return originalCreate.call(this, wrappedParams);
    };

    const originalCreateMany = result.createMany;
    result.createMany = async function (params: any) {
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "createMany",
      });
      if (Array.isArray(wrappedParams?.data) === true) {
        const tenantId = await getTenant();
        for (const data of wrappedParams.data) {
          await removeDataForWrongTenant(uid, tenantId, data);
        }
      }

      return originalCreateMany.call(this, wrappedParams);
    };

    const originalUpdate = result.update;
    result.update = async function (params: any) {
      const wrappedParams = await wrapParams(params, { uid, action: "update" });
      await removeDataForWrongTenant(
        uid,
        await getTenant(),
        wrappedParams.data
      );

      return originalUpdate.call(this, wrappedParams);
    };

    const originalUpdateMany = result.updateMany;
    result.updateMany = async function (params: any) {
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "updateMany",
      });
      if (Array.isArray(params?.data) === true) {
        const tenantId = await getTenant();
        for (const data of wrappedParams.data) {
          await removeDataForWrongTenant(uid, tenantId, data);
        }
      }

      return originalUpdateMany.call(this, wrappedParams);
    };

    const originalDelete = result.delete;
    result.delete = async function (params: any) {
      const wrappedParams = await wrapParams(params, { uid, action: "delete" });
      return originalDelete.call(this, wrappedParams);
    };

    const originalDeleteMany = result.deleteMany;
    result.deleteMany = async function (params: any) {
      const wrappedParams = await wrapParams(params, {
        uid,
        action: "deleteMany",
      });

      return originalDeleteMany.call(this, wrappedParams);
    };

    const originalCount = result.count;
    result.count = async function (params: any) {
      const wrappedParams = await wrapParams(params, { uid, action: "count" });

      return originalCount.call(this, wrappedParams);
    };

    return result;
  };

  const actions = [
    {
      section: "plugins",
      displayName: "Read",
      uid: "read",
      pluginName: "multitenancy",
    },
  ];

  await (strapi as any).admin.services.permission.actionProvider.registerMany(actions);
};
