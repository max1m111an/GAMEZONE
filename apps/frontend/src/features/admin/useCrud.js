import { getAccessToken } from "../auth/authClient.js";
import { api } from "../../shared/api/request.js";
import useResource from "../../shared/api/useResource.js";

export default function useCrud(path) {
  const resource = useResource(path);

  async function mutate(method, url, values) {
    const token = await getAccessToken();
    await api(url, {
      method,
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(values),
    });
    await resource.refresh();
  }

  return {
    ...resource,
    create: (values) => mutate("POST", path, values),
    update: (id, values) => mutate("PUT", `${path}/${id}`, values),
    remove: (id) => mutate("DELETE", `${path}/${id}`),
  };
}
