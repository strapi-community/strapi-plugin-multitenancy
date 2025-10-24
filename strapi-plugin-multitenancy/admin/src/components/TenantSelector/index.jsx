/**
 *
 * PluginIcon
 *
 */
import { useQueryClient } from "react-query";
import React, { useState, useEffect } from "react";
import { SingleSelectOption, SingleSelect, Field  } from "@strapi/design-system";
import { useFetchClient } from "@strapi/strapi/admin";
const TenantSelector = () => {
  const { get, post } = useFetchClient();
  const [value, setValue] = useState();
  const [tenants, setTenants] = useState([]);
  const queryClient = useQueryClient();
  const queryCache = queryClient.getQueryCache();
  const queryKeys = queryCache.getAll().map((cache) => cache.queryKey);
  console.log(queryKeys);

  useEffect(() => {
    async function fetchData() {
      const myTenants = await get("/multitenancy/tenants/me");
      setTenants(myTenants.data);
      const currentServer = await get("/multitenancy/current-tenant");
      setValue(currentServer.data.tenant);
    }
    fetchData();
  }, []);
  const onChange = (value) => {
    setValue(value);
    post("/multitenancy/current-tenant", { tenant: value });
    window.location.reload(false);
  };
  return (
    <Field.Root name="select-tenant">
      <Field.Label>
          Select Tenants
      </Field.Label>
      <SingleSelect onClear={() => {}} value={value} onChange={onChange}>
      {tenants.map((info) => (
        <SingleSelectOption value={info.name}>{info.name}</SingleSelectOption>
      ))}
    </SingleSelect>
   </Field.Root>
  );
};

export default TenantSelector;
