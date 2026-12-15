/** Load and save the `.dsh` folder layer. localStorage stays the live cache. */
import { mergeFolderLayer, parseFolderLayer } from "../folder-layer.js";
/** Authenticated route registered by the node half. */
const ROUTE = '/api/workspace-ui/folders';
function layerOf(store) {
    const snap = store.getSnapshot();
    return {
        extraFoldersByWorkspace: snap.extraFoldersByWorkspace ?? {},
        primaryByWorkspace: snap.primaryByWorkspace ?? {},
        ...(snap.sectionsEnabled === undefined ? {} : { sectionsEnabled: snap.sectionsEnabled }),
        ...(snap.sections === undefined ? {} : { sections: snap.sections }),
    };
}
async function readFileLayer() {
    const response = await fetch(ROUTE, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok)
        return undefined;
    return parseFolderLayer(await response.text());
}
async function writeFileLayer(layer) {
    const response = await fetch(ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(layer),
    });
    if (!response.ok)
        throw new Error(`folder layer save failed: ${response.status}`);
}
/**
 * Union the home file into the viewing store, then keep the file current.
 * A missing route (plugin node half not active) leaves the local store alone.
 * @param store - the browser viewing-store instance.
 */
export function syncFolderLayer(store) {
    let posted = '';
    let ready = false;
    let writes = Promise.resolve();
    let loadAttempts = 0;
    const READ_RETRY_DELAYS = [3_000, 10_000, 30_000];
    const publish = () => {
        if (!ready)
            return;
        const layer = layerOf(store);
        const body = JSON.stringify(layer);
        if (body === posted)
            return;
        posted = body;
        // 串行写入：连续操作时后一次写必须等前一次完成，避免乱序覆盖
        writes = writes.then(() => writeFileLayer(layer)).catch((error) => {
            posted = '';
            console.warn('workspace folder layer was not saved:', error);
        });
    };
    store.subscribe(publish);
    const retryLoad = () => {
        const delay = READ_RETRY_DELAYS[loadAttempts];
        if (delay === undefined) {
            ready = true;
            publish();
            return;
        }
        loadAttempts += 1;
        setTimeout(load, delay);
    };
    // 读取失败（凭据刷新、网络抖动、路由晚挂载）按 3s → 10s → 30s 重试，全部失败后再以本地缓存为准。
    const load = () => {
        void readFileLayer().then((file) => {
            if (file !== undefined) {
                const merged = mergeFolderLayer(layerOf(store), file);
                if (merged.changed)
                    store.actions.installFolderLayer(merged.layer);
                ready = true;
                publish();
                return;
            }
            retryLoad();
        }).catch((error) => {
            console.warn('workspace folder layer was not loaded:', error);
            retryLoad();
        });
    };
    load();
}
//# sourceMappingURL=folder-sync.js.map