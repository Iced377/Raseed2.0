import { db, auth } from "@/lib/firebase/client";
import {
    collection,
    doc,
    getDocs,
    getDoc,
    addDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    documentId,
    writeBatch
} from "firebase/firestore";
import { GoogleAuthProvider, signInWithPopup, signOut as fbSignOut } from "firebase/auth";

class FirebaseSingleQueryBuilder {
    private builder: FirebaseQueryBuilder;

    constructor(builder: FirebaseQueryBuilder) {
        this.builder = builder;
    }

    async then<TResult1 = { data: Record<string, any> | null; error: any }, TResult2 = never>(
        onfulfilled?: ((value: { data: Record<string, any> | null; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
    ): Promise<TResult1 | TResult2> {
        try {
            (this.builder as any).isSingle = true;
            const res = await (this.builder as any).execute();
            if (onfulfilled) return onfulfilled(res);
            return res as any;
        } catch (err) {
            if (onrejected) return onrejected(err);
            throw err;
        }
    }
}

class FirebaseQueryBuilder {
    private table: string;
    private filters: Array<{ field: any; operator: string; value: any }> = [];
    private orderByField: string | null = null;
    private orderDirection: "asc" | "desc" = "asc";
    private limitCount: number | null = null;
    public isSingle: boolean = false;
    public isDelete: boolean = false;
    public isUpdate: boolean = false;
    public updatePayload: any = null;
    public isInsert: boolean = false;
    public insertPayload: any = null;
    public isUpsert: boolean = false;
    public upsertPayload: any = null;

    constructor(table: string) {
        this.table = table;
    }

    select(columns: string = "*") {
        // Ignored in Firestore, it retrieves full docs
        return this;
    }

    eq(field: string, value: any) {
        if (field === "id") {
            this.filters.push({ field: documentId(), operator: "==", value });
        } else {
            this.filters.push({ field, operator: "==", value });
        }
        return this;
    }

    in(field: string, values: any[]) {
        if (values.length > 0) {
            const targetField = field === "id" ? documentId() : field;
            // Firestore limit is 30 items for 'in' query. We divide or assume normal lists.
            this.filters.push({ field: targetField, operator: "in", value: values });
        }
        return this;
    }

    order(field: string, options?: { ascending?: boolean }) {
        this.orderByField = field;
        this.orderDirection = options?.ascending !== false ? "asc" : "desc";
        return this;
    }

    limit(count: number) {
        this.limitCount = count;
        return this;
    }

    single() {
        return new FirebaseSingleQueryBuilder(this);
    }

    // Thenable implementation makes this object directly awaitable (just like a Promise)
    async then<TResult1 = { data: Record<string, any>[] | null; error: any }, TResult2 = never>(
        onfulfilled?: ((value: { data: Record<string, any>[] | null; error: any }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
    ): Promise<TResult1 | TResult2> {
        try {
            const res = await this.execute();
            if (onfulfilled) return onfulfilled(res);
            return res as any;
        } catch (err) {
            if (onrejected) return onrejected(err);
            throw err;
        }
    }

    public async execute(): Promise<{ data: any; error: any }> {
        if (this.isInsert) {
            const payloads = Array.isArray(this.insertPayload) ? this.insertPayload : [this.insertPayload];
            const results = [];

            for (const p of payloads) {
                const dataToSave = { ...p };
                let docRef;

                if (dataToSave.id) {
                    docRef = doc(db, this.table, dataToSave.id);
                    delete dataToSave.id;
                    await setDoc(docRef, dataToSave);
                    results.push({ id: docRef.id, ...dataToSave });
                } else {
                    docRef = await addDoc(collection(db, this.table), dataToSave);
                    results.push({ id: docRef.id, ...dataToSave });
                }
            }

            const resData = Array.isArray(this.insertPayload) ? results : results[0];
            return { data: this.isSingle && Array.isArray(resData) ? resData[0] : resData, error: null as any };
        }

        if (this.isUpsert) {
            const payloads = Array.isArray(this.upsertPayload) ? this.upsertPayload : [this.upsertPayload];
            const results = [];

            for (const p of payloads) {
                let docId = p.id;
                const dataToSave = { ...p };

                if (docId) {
                    delete dataToSave.id;
                }

                // Fallback lookup if id is missing in specific conditions
                if (!docId && p.user_id && p.age && this.table === "expense_events") {
                    const qLookup = query(
                        collection(db, this.table),
                        where("user_id", "==", p.user_id),
                        where("age", "==", p.age)
                    );
                    const snap = await getDocs(qLookup);
                    if (!snap.empty) {
                        docId = snap.docs[0].id;
                    }
                }

                if (docId) {
                    const docRef = doc(db, this.table, docId);
                    await setDoc(docRef, dataToSave, { merge: true });
                    results.push({ id: docId, ...dataToSave });
                } else {
                    const docRef = await addDoc(collection(db, this.table), dataToSave);
                    results.push({ id: docRef.id, ...dataToSave });
                }
            }

            const resData = Array.isArray(this.upsertPayload) ? results : results[0];
            return { data: this.isSingle && Array.isArray(resData) ? resData[0] : resData, error: null as any };
        }

        const colRef = collection(db, this.table);
        let q = query(colRef);

        this.filters.forEach(f => {
            q = query(q, where(f.field, f.operator as any, f.value));
        });

        if (this.orderByField) {
            q = query(q, orderBy(this.orderByField, this.orderDirection));
        }

        if (this.limitCount) {
            q = query(q, limit(this.limitCount));
        }

        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs.map(docSnapshot => {
            const docData = docSnapshot.data();
            return { id: docSnapshot.id, ...docData };
        });

        if (this.isDelete) {
            for (const docInfo of data) {
                const docRef = doc(db, this.table, docInfo.id);
                await deleteDoc(docRef);
            }
            return { data, error: null as any };
        }

        if (this.isUpdate) {
            for (const docInfo of data) {
                const docRef = doc(db, this.table, docInfo.id);
                const cleanPayload = { ...this.updatePayload };
                delete cleanPayload.id;
                await updateDoc(docRef, cleanPayload);
            }
            return { data: data.map(d => ({ ...d, ...this.updatePayload })), error: null as any };
        }

        if (this.isSingle) {
            return { data: data[0] || null, error: null as any };
        }

        return { data, error: null as any };
    }

    insert(payload: any | any[]) {
        this.isInsert = true;
        this.insertPayload = payload;
        return this;
    }

    update(payload: any) {
        this.isUpdate = true;
        this.updatePayload = payload;
        return this;
    }

    delete() {
        this.isDelete = true;
        return this;
    }

    upsert(payload: any | any[], options?: { onConflict?: string }) {
        this.isUpsert = true;
        this.upsertPayload = payload;
        return this;
    }
}

class FirebaseAuthAdapter {
    async getUser() {
        const user = auth.currentUser;
        if (user) {
            return {
                data: {
                    user: {
                        id: user.uid,
                        email: user.email,
                        email_confirmed_at: new Date().toISOString(),
                        user_metadata: {
                            full_name: user.displayName || ""
                        }
                    }
                },
                error: null as any
            };
        }
        return { data: { user: null }, error: null as any };
    }

    async signInWithOAuth({ provider, options }: { provider: string; options?: { redirectTo?: string } }) {
        const googleProvider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;

        // Set secure auth cookie so next.js server components can resolve authentication
        document.cookie = `firebase_uid=${user.uid}; path=/; max-age=31536000; SameSite=Lax`;

        // Client-side Database Trigger Replication:
        // Ensure user has a profile document upon signing in
        const profileRef = doc(db, "profiles", user.uid);
        const profileSnap = await getDoc(profileRef);

        if (!profileSnap.exists()) {
            const fullName = user.displayName || "";
            const spaceIdx = fullName.indexOf(" ");
            const firstName = spaceIdx !== -1 ? fullName.substring(0, spaceIdx) : fullName;
            const lastName = spaceIdx !== -1 ? fullName.substring(spaceIdx + 1) : "";

            await setDoc(profileRef, {
                first_name: firstName,
                last_name: lastName,
                date_of_birth: "1990-01-01",
                target_retirement_age: 65,
                currency: "USD",
                life_expectancy: 90,
                created_at: new Date().toISOString()
            });
        }

        if (options?.redirectTo) {
            window.location.href = options.redirectTo;
        } else {
            window.location.href = "/";
        }

        return { data: { user }, error: null as any };
    }

    async signOut() {
        await fbSignOut(auth);
        // Clear secure auth cookie
        document.cookie = "firebase_uid=; path=/; max-age=0; SameSite=Lax";
        return { error: null as any };
    }

    onAuthStateChange(callback: (event: string, session: any) => void) {
        const unsubscribe = auth.onAuthStateChanged(user => {
            if (user) {
                // Keep cookie synchronized
                document.cookie = `firebase_uid=${user.uid}; path=/; max-age=31536000; SameSite=Lax`;
                
                const session = {
                    user: {
                        id: user.uid,
                        email: user.email,
                        user_metadata: {
                            full_name: user.displayName || ""
                        }
                    }
                };
                callback("SIGNED_IN", session);
            } else {
                document.cookie = "firebase_uid=; path=/; max-age=0; SameSite=Lax";
                callback("SIGNED_OUT", null);
            }
        });

        return {
            data: {
                subscription: {
                    unsubscribe: () => unsubscribe()
                }
            }
        };
    }
}

class FirebaseClient {
    auth = new FirebaseAuthAdapter();

    from(table: string) {
        return new FirebaseQueryBuilder(table);
    }

    async rpc(functionName: string, params?: any) {
        const user = auth.currentUser;
        if (!user) {
            return { error: new Error("User not authenticated") };
        }

        if (functionName === "capture_wealth_snapshot") {
            // Retrieve assets and liabilities to calculate dynamic sum
            const assetsSnap = await getDocs(query(collection(db, "assets"), where("user_id", "==", user.uid)));
            const liabilitiesSnap = await getDocs(query(collection(db, "liabilities"), where("user_id", "==", user.uid)));

            const assets = assetsSnap.docs.map(d => d.data());
            const liabilities = liabilitiesSnap.docs.map(d => d.data());

            const totalAssets = assets.reduce((sum, a) => sum + (Number(a.monitor_value) || 0), 0);
            const totalLiabilities = liabilities.reduce((sum, l) => sum + (Number(l.balance) || 0), 0);
            const netWorth = totalAssets - totalLiabilities;
            const dateToday = new Date().toISOString().split("T")[0];

            // 1. Add record into wealth_history
            await addDoc(collection(db, "wealth_history"), {
                user_id: user.uid,
                date: dateToday,
                net_worth: netWorth,
                created_at: new Date().toISOString()
            });

            // 2. Add records into asset_history
            for (const assetDoc of assetsSnap.docs) {
                const asset = assetDoc.data();
                await addDoc(collection(db, "asset_history"), {
                    item_id: assetDoc.id,
                    user_id: user.uid,
                    date: dateToday,
                    value: Number(asset.monitor_value) || 0,
                    created_at: new Date().toISOString()
                });
            }

            // 3. Add records into liability_history
            for (const liabilityDoc of liabilitiesSnap.docs) {
                const liability = liabilityDoc.data();
                await addDoc(collection(db, "liability_history"), {
                    item_id: liabilityDoc.id,
                    user_id: user.uid,
                    date: dateToday,
                    value: Number(liability.balance) || 0,
                    created_at: new Date().toISOString()
                });
            }

            return { data: true, error: null as any };
        }

        if (functionName === "clear_user_financial_data") {
            const collectionsToClear = [
                "assets",
                "liabilities",
                "income_streams",
                "financial_goals",
                "expense_events",
                "tax_events",
                "wealth_history",
                "asset_history",
                "liability_history"
            ];

            for (const colName of collectionsToClear) {
                const q = query(collection(db, colName), where("user_id", "==", user.uid));
                const snap = await getDocs(q);
                for (const docItem of snap.docs) {
                    await deleteDoc(doc(db, colName, docItem.id));
                }
            }

            return { data: true, error: null as any };
        }

        if (functionName === "delete_financial_record_ids") {
            const tableName = params?.table_name;
            const recordIds = params?.ids || [];

            for (const recordId of recordIds) {
                await deleteDoc(doc(db, tableName, recordId));
            }

            return { data: true, error: null as any };
        }

        return { error: new Error(`RPC function ${functionName} not implemented`) as any };
    }
}

// Global cached client instance
let cachedClient: FirebaseClient | null = null;

export function createClient() {
    if (!cachedClient) {
        cachedClient = new FirebaseClient();
    }
    return cachedClient;
}
