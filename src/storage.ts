import { initialState, type State } from "./domain";
export interface FinanceRepository {
  load(): Promise<State>;
  save(state: State): Promise<State>;
}
export function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("control-local", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("backups", { autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error("Cierra otras pestañas de Control para actualizar."));
  });
}
export class IndexedDBRepository implements FinanceRepository {
  async load() {
    const db = await openDatabase();
    return new Promise<State>((resolve, reject) => {
      const tx = db.transaction("state", "readonly");
      const r = tx.objectStore("state").get("main");
      tx.oncomplete = () => {
        db.close();
        resolve(r.result ?? initialState());
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }
  async save(state: State, backup = false) {
    const db = await openDatabase();
    return new Promise<State>((resolve, reject) => {
      const tx = db.transaction(["state", "backups"], "readwrite");
      const store = tx.objectStore("state");
      const get = store.get("main");
      let next: State;
      let conflict = false;
      get.onsuccess = () => {
        const previous = get.result as State | undefined;
        if (previous && previous.revision !== state.revision) {
          conflict = true;
          tx.abort();
          return;
        }
        if (backup && previous) tx.objectStore("backups").add(previous);
        next = { ...state, revision: state.revision + 1 };
        store.put(next, "main");
      };
      tx.oncomplete = () => {
        db.close();
        resolve(next);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        reject(
          new Error(
            conflict
              ? "Los datos cambiaron en otra pestaña. Recarga antes de continuar."
              : "No se pudo guardar. Revisa el espacio disponible; tus cambios no se aplicaron.",
          ),
        );
      };
    });
  }
  async recovery() {
    const db = await openDatabase();
    return new Promise<State | undefined>((resolve, reject) => {
      const tx = db.transaction("backups", "readonly");
      const r = tx.objectStore("backups").openCursor(null, "prev");
      r.onsuccess = () => {
        const v = r.result?.value as State | undefined;
        db.close();
        resolve(v);
      };
      r.onerror = () => reject(r.error);
    });
  }
}
export const repository = new IndexedDBRepository();
