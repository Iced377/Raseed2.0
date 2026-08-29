import { db } from "@/lib/firebase/client";
import { cookies } from "next/headers";
import {
    collection,
    doc,
    getDocs,
    getDoc,
    query,
    where,
    orderBy,
    limit,
    documentId
} from "firebase/firestore";

class FirebaseServerSingleQueryBuilder {
    private builder: FirebaseServerQueryBuilder;

    constructor(builder: FirebaseServerQueryBuilder) {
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

class FirebaseServerQueryBuilder {
    private table: string;
    private filters: Array<{ field: any; operator: string; value: any }> = [];
    private orderByField: string | null = null;
    private orderDirection: "asc" | "desc" = "asc";
    private limitCount: number | null = null;
    public isSingle: boolean = false;

    constructor(table: string) {
        this.table = table;
    }

    select(columns: string = "*") {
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
        return new FirebaseServerSingleQueryBuilder(this);
    }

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

        if (this.isSingle) {
            return { data: data[0] || null, error: null as any };
        }

        return { data, error: null as any };
    }
}

class FirebaseServerAuthAdapter {
    private uid: string | null;

    constructor(uid: string | null) {
        this.uid = uid;
    }

    async getUser() {
        if (this.uid) {
            return {
                data: {
                    user: {
                        id: this.uid,
                        email: "",
                        user_metadata: {
                            full_name: ""
                        }
                    }
                },
                error: null as any
            };
        }
        return { data: { user: null }, error: null as any };
    }
}

class FirebaseServerClient {
    auth: FirebaseServerAuthAdapter;

    constructor(uid: string | null) {
        this.auth = new FirebaseServerAuthAdapter(uid);
    }

    from(table: string) {
        return new FirebaseServerQueryBuilder(table);
    }

    async rpc(functionName: string, params?: any) {
        // Typically RPC actions (like snapshotting or resetting) are done from client actions,
        // but if server components trigger them, we can return not implemented or map as needed.
        return { error: new Error(`RPC function ${functionName} not implemented server-side`) };
    }
}

export async function createClient() {
    const cookieStore = await cookies();
    const uid = cookieStore.get("firebase_uid")?.value || null;

    return new FirebaseServerClient(uid);
}
