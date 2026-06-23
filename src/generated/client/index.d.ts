
/**
 * Client
**/

import * as runtime from './runtime/client.js';
import $Types = runtime.Types // general types
import $Public = runtime.Types.Public
import $Utils = runtime.Types.Utils
import $Extensions = runtime.Types.Extensions
import $Result = runtime.Types.Result

export type PrismaPromise<T> = $Public.PrismaPromise<T>


/**
 * Model Business
 * 
 */
export type Business = $Result.DefaultSelection<Prisma.$BusinessPayload>
/**
 * Model BusinessReview
 * 
 */
export type BusinessReview = $Result.DefaultSelection<Prisma.$BusinessReviewPayload>
/**
 * Model ScrapeJob
 * 
 */
export type ScrapeJob = $Result.DefaultSelection<Prisma.$ScrapeJobPayload>
/**
 * Model User
 * 
 */
export type User = $Result.DefaultSelection<Prisma.$UserPayload>
/**
 * Model Timeline
 * 
 */
export type Timeline = $Result.DefaultSelection<Prisma.$TimelinePayload>
/**
 * Model AutosenderConfig
 * 
 */
export type AutosenderConfig = $Result.DefaultSelection<Prisma.$AutosenderConfigPayload>
/**
 * Model AutosenderLog
 * 
 */
export type AutosenderLog = $Result.DefaultSelection<Prisma.$AutosenderLogPayload>

/**
 * Enums
 */
export namespace $Enums {
  export const UserRole: {
  USER: 'USER',
  SUPERADMIN: 'SUPERADMIN'
};

export type UserRole = (typeof UserRole)[keyof typeof UserRole]


export const BusinessStatus: {
  POTENTIAL: 'POTENTIAL',
  LEAD: 'LEAD',
  CUSTOMER: 'CUSTOMER',
  ARCHIVED: 'ARCHIVED'
};

export type BusinessStatus = (typeof BusinessStatus)[keyof typeof BusinessStatus]


export const LeadStatus: {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  PROPOSAL: 'PROPOSAL',
  NEGOTIATION: 'NEGOTIATION',
  WON: 'WON',
  LOST: 'LOST'
};

export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus]


export const TimelineType: {
  CALL: 'CALL',
  WHATSAPP: 'WHATSAPP',
  EMAIL: 'EMAIL',
  SITE_VISIT: 'SITE_VISIT',
  NOTE: 'NOTE',
  CUSTOM: 'CUSTOM',
  LEAD_CONVERSION: 'LEAD_CONVERSION'
};

export type TimelineType = (typeof TimelineType)[keyof typeof TimelineType]

}

export type UserRole = $Enums.UserRole

export const UserRole: typeof $Enums.UserRole

export type BusinessStatus = $Enums.BusinessStatus

export const BusinessStatus: typeof $Enums.BusinessStatus

export type LeadStatus = $Enums.LeadStatus

export const LeadStatus: typeof $Enums.LeadStatus

export type TimelineType = $Enums.TimelineType

export const TimelineType: typeof $Enums.TimelineType

/**
 * ##  Prisma Client ʲˢ
 *
 * Type-safe database client for TypeScript & Node.js
 * @example
 * ```
 * const prisma = new PrismaClient({
 *   adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
 * })
 * // Fetch zero or more Businesses
 * const businesses = await prisma.business.findMany()
 * ```
 *
 *
 * Read more in our [docs](https://pris.ly/d/client).
 */
export class PrismaClient<
  ClientOptions extends Prisma.PrismaClientOptions = Prisma.PrismaClientOptions,
  const U = 'log' extends keyof ClientOptions ? ClientOptions['log'] extends Array<Prisma.LogLevel | Prisma.LogDefinition> ? Prisma.GetEvents<ClientOptions['log']> : never : never,
  ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs
> {
  [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['other'] }

    /**
   * ##  Prisma Client ʲˢ
   *
   * Type-safe database client for TypeScript & Node.js
   * @example
   * ```
   * const prisma = new PrismaClient({
   *   adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL })
   * })
   * // Fetch zero or more Businesses
   * const businesses = await prisma.business.findMany()
   * ```
   *
   *
   * Read more in our [docs](https://pris.ly/d/client).
   */

  constructor(optionsArg ?: Prisma.Subset<ClientOptions, Prisma.PrismaClientOptions>);
  $on<V extends U>(eventType: V, callback: (event: V extends 'query' ? Prisma.QueryEvent : Prisma.LogEvent) => void): PrismaClient;

  /**
   * Connect with the database
   */
  $connect(): $Utils.JsPromise<void>;

  /**
   * Disconnect from the database
   */
  $disconnect(): $Utils.JsPromise<void>;

/**
   * Executes a prepared raw query and returns the number of affected rows.
   * @example
   * ```
   * const result = await prisma.$executeRaw`UPDATE User SET cool = ${true} WHERE email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://pris.ly/d/raw-queries).
   */
  $executeRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Executes a raw query and returns the number of affected rows.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$executeRawUnsafe('UPDATE User SET cool = $1 WHERE email = $2 ;', true, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://pris.ly/d/raw-queries).
   */
  $executeRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<number>;

  /**
   * Performs a prepared raw query and returns the `SELECT` data.
   * @example
   * ```
   * const result = await prisma.$queryRaw`SELECT * FROM User WHERE id = ${1} OR email = ${'user@email.com'};`
   * ```
   *
   * Read more in our [docs](https://pris.ly/d/raw-queries).
   */
  $queryRaw<T = unknown>(query: TemplateStringsArray | Prisma.Sql, ...values: any[]): Prisma.PrismaPromise<T>;

  /**
   * Performs a raw query and returns the `SELECT` data.
   * Susceptible to SQL injections, see documentation.
   * @example
   * ```
   * const result = await prisma.$queryRawUnsafe('SELECT * FROM User WHERE id = $1 OR email = $2;', 1, 'user@email.com')
   * ```
   *
   * Read more in our [docs](https://pris.ly/d/raw-queries).
   */
  $queryRawUnsafe<T = unknown>(query: string, ...values: any[]): Prisma.PrismaPromise<T>;


  /**
   * Allows the running of a sequence of read/write operations that are guaranteed to either succeed or fail as a whole.
   * @example
   * ```
   * const [george, bob, alice] = await prisma.$transaction([
   *   prisma.user.create({ data: { name: 'George' } }),
   *   prisma.user.create({ data: { name: 'Bob' } }),
   *   prisma.user.create({ data: { name: 'Alice' } }),
   * ])
   * ```
   * 
   * Read more in our [docs](https://www.prisma.io/docs/orm/prisma-client/queries/transactions).
   */
  $transaction<P extends Prisma.PrismaPromise<any>[]>(arg: [...P], options?: { isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<runtime.Types.Utils.UnwrapTuple<P>>

  $transaction<R>(fn: (prisma: Omit<PrismaClient, runtime.ITXClientDenyList>) => $Utils.JsPromise<R>, options?: { maxWait?: number, timeout?: number, isolationLevel?: Prisma.TransactionIsolationLevel }): $Utils.JsPromise<R>

  $extends: $Extensions.ExtendsHook<"extends", Prisma.TypeMapCb<ClientOptions>, ExtArgs, $Utils.Call<Prisma.TypeMapCb<ClientOptions>, {
    extArgs: ExtArgs
  }>>

      /**
   * `prisma.business`: Exposes CRUD operations for the **Business** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Businesses
    * const businesses = await prisma.business.findMany()
    * ```
    */
  get business(): Prisma.BusinessDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.businessReview`: Exposes CRUD operations for the **BusinessReview** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more BusinessReviews
    * const businessReviews = await prisma.businessReview.findMany()
    * ```
    */
  get businessReview(): Prisma.BusinessReviewDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.scrapeJob`: Exposes CRUD operations for the **ScrapeJob** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more ScrapeJobs
    * const scrapeJobs = await prisma.scrapeJob.findMany()
    * ```
    */
  get scrapeJob(): Prisma.ScrapeJobDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.user`: Exposes CRUD operations for the **User** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Users
    * const users = await prisma.user.findMany()
    * ```
    */
  get user(): Prisma.UserDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.timeline`: Exposes CRUD operations for the **Timeline** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more Timelines
    * const timelines = await prisma.timeline.findMany()
    * ```
    */
  get timeline(): Prisma.TimelineDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.autosenderConfig`: Exposes CRUD operations for the **AutosenderConfig** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AutosenderConfigs
    * const autosenderConfigs = await prisma.autosenderConfig.findMany()
    * ```
    */
  get autosenderConfig(): Prisma.AutosenderConfigDelegate<ExtArgs, ClientOptions>;

  /**
   * `prisma.autosenderLog`: Exposes CRUD operations for the **AutosenderLog** model.
    * Example usage:
    * ```ts
    * // Fetch zero or more AutosenderLogs
    * const autosenderLogs = await prisma.autosenderLog.findMany()
    * ```
    */
  get autosenderLog(): Prisma.AutosenderLogDelegate<ExtArgs, ClientOptions>;
}

export namespace Prisma {
  export import DMMF = runtime.DMMF

  export type PrismaPromise<T> = $Public.PrismaPromise<T>

  /**
   * Validator
   */
  export import validator = runtime.Public.validator

  /**
   * Prisma Errors
   */
  export import PrismaClientKnownRequestError = runtime.PrismaClientKnownRequestError
  export import PrismaClientUnknownRequestError = runtime.PrismaClientUnknownRequestError
  export import PrismaClientRustPanicError = runtime.PrismaClientRustPanicError
  export import PrismaClientInitializationError = runtime.PrismaClientInitializationError
  export import PrismaClientValidationError = runtime.PrismaClientValidationError

  /**
   * Re-export of sql-template-tag
   */
  export import sql = runtime.sqltag
  export import empty = runtime.empty
  export import join = runtime.join
  export import raw = runtime.raw
  export import Sql = runtime.Sql



  /**
   * Decimal.js
   */
  export import Decimal = runtime.Decimal

  export type DecimalJsLike = runtime.DecimalJsLike

  /**
  * Extensions
  */
  export import Extension = $Extensions.UserArgs
  export import getExtensionContext = runtime.Extensions.getExtensionContext
  export import Args = $Public.Args
  export import Payload = $Public.Payload
  export import Result = $Public.Result
  export import Exact = $Public.Exact

  /**
   * Prisma Client JS version: 7.6.0
   * Query Engine version: 75cbdc1eb7150937890ad5465d861175c6624711
   */
  export type PrismaVersion = {
    client: string
    engine: string
  }

  export const prismaVersion: PrismaVersion

  /**
   * Utility Types
   */


  export import Bytes = runtime.Bytes
  export import JsonObject = runtime.JsonObject
  export import JsonArray = runtime.JsonArray
  export import JsonValue = runtime.JsonValue
  export import InputJsonObject = runtime.InputJsonObject
  export import InputJsonArray = runtime.InputJsonArray
  export import InputJsonValue = runtime.InputJsonValue

  /**
   * Types of the values used to represent different kinds of `null` values when working with JSON fields.
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  namespace NullTypes {
    /**
    * Type of `Prisma.DbNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.DbNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class DbNull {
      private DbNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.JsonNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.JsonNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class JsonNull {
      private JsonNull: never
      private constructor()
    }

    /**
    * Type of `Prisma.AnyNull`.
    *
    * You cannot use other instances of this class. Please use the `Prisma.AnyNull` value.
    *
    * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
    */
    class AnyNull {
      private AnyNull: never
      private constructor()
    }
  }

  /**
   * Helper for filtering JSON entries that have `null` on the database (empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const DbNull: NullTypes.DbNull

  /**
   * Helper for filtering JSON entries that have JSON `null` values (not empty on the db)
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const JsonNull: NullTypes.JsonNull

  /**
   * Helper for filtering JSON entries that are `Prisma.DbNull` or `Prisma.JsonNull`
   *
   * @see https://www.prisma.io/docs/concepts/components/prisma-client/working-with-fields/working-with-json-fields#filtering-on-a-json-field
   */
  export const AnyNull: NullTypes.AnyNull

  type SelectAndInclude = {
    select: any
    include: any
  }

  type SelectAndOmit = {
    select: any
    omit: any
  }

  /**
   * Get the type of the value, that the Promise holds.
   */
  export type PromiseType<T extends PromiseLike<any>> = T extends PromiseLike<infer U> ? U : T;

  /**
   * Get the return type of a function which returns a Promise.
   */
  export type PromiseReturnType<T extends (...args: any) => $Utils.JsPromise<any>> = PromiseType<ReturnType<T>>

  /**
   * From T, pick a set of properties whose keys are in the union K
   */
  type Prisma__Pick<T, K extends keyof T> = {
      [P in K]: T[P];
  };


  export type Enumerable<T> = T | Array<T>;

  export type RequiredKeys<T> = {
    [K in keyof T]-?: {} extends Prisma__Pick<T, K> ? never : K
  }[keyof T]

  export type TruthyKeys<T> = keyof {
    [K in keyof T as T[K] extends false | undefined | null ? never : K]: K
  }

  export type TrueKeys<T> = TruthyKeys<Prisma__Pick<T, RequiredKeys<T>>>

  /**
   * Subset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection
   */
  export type Subset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never;
  };

  /**
   * SelectSubset
   * @desc From `T` pick properties that exist in `U`. Simple version of Intersection.
   * Additionally, it validates, if both select and include are present. If the case, it errors.
   */
  export type SelectSubset<T, U> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    (T extends SelectAndInclude
      ? 'Please either choose `select` or `include`.'
      : T extends SelectAndOmit
        ? 'Please either choose `select` or `omit`.'
        : {})

  /**
   * Subset + Intersection
   * @desc From `T` pick properties that exist in `U` and intersect `K`
   */
  export type SubsetIntersection<T, U, K> = {
    [key in keyof T]: key extends keyof U ? T[key] : never
  } &
    K

  type Without<T, U> = { [P in Exclude<keyof T, keyof U>]?: never };

  /**
   * XOR is needed to have a real mutually exclusive union type
   * https://stackoverflow.com/questions/42123407/does-typescript-support-mutually-exclusive-types
   */
  type XOR<T, U> =
    T extends object ?
    U extends object ?
      (Without<T, U> & U) | (Without<U, T> & T)
    : U : T


  /**
   * Is T a Record?
   */
  type IsObject<T extends any> = T extends Array<any>
  ? False
  : T extends Date
  ? False
  : T extends Uint8Array
  ? False
  : T extends BigInt
  ? False
  : T extends object
  ? True
  : False


  /**
   * If it's T[], return T
   */
  export type UnEnumerate<T extends unknown> = T extends Array<infer U> ? U : T

  /**
   * From ts-toolbelt
   */

  type __Either<O extends object, K extends Key> = Omit<O, K> &
    {
      // Merge all but K
      [P in K]: Prisma__Pick<O, P & keyof O> // With K possibilities
    }[K]

  type EitherStrict<O extends object, K extends Key> = Strict<__Either<O, K>>

  type EitherLoose<O extends object, K extends Key> = ComputeRaw<__Either<O, K>>

  type _Either<
    O extends object,
    K extends Key,
    strict extends Boolean
  > = {
    1: EitherStrict<O, K>
    0: EitherLoose<O, K>
  }[strict]

  type Either<
    O extends object,
    K extends Key,
    strict extends Boolean = 1
  > = O extends unknown ? _Either<O, K, strict> : never

  export type Union = any

  type PatchUndefined<O extends object, O1 extends object> = {
    [K in keyof O]: O[K] extends undefined ? At<O1, K> : O[K]
  } & {}

  /** Helper Types for "Merge" **/
  export type IntersectOf<U extends Union> = (
    U extends unknown ? (k: U) => void : never
  ) extends (k: infer I) => void
    ? I
    : never

  export type Overwrite<O extends object, O1 extends object> = {
      [K in keyof O]: K extends keyof O1 ? O1[K] : O[K];
  } & {};

  type _Merge<U extends object> = IntersectOf<Overwrite<U, {
      [K in keyof U]-?: At<U, K>;
  }>>;

  type Key = string | number | symbol;
  type AtBasic<O extends object, K extends Key> = K extends keyof O ? O[K] : never;
  type AtStrict<O extends object, K extends Key> = O[K & keyof O];
  type AtLoose<O extends object, K extends Key> = O extends unknown ? AtStrict<O, K> : never;
  export type At<O extends object, K extends Key, strict extends Boolean = 1> = {
      1: AtStrict<O, K>;
      0: AtLoose<O, K>;
  }[strict];

  export type ComputeRaw<A extends any> = A extends Function ? A : {
    [K in keyof A]: A[K];
  } & {};

  export type OptionalFlat<O> = {
    [K in keyof O]?: O[K];
  } & {};

  type _Record<K extends keyof any, T> = {
    [P in K]: T;
  };

  // cause typescript not to expand types and preserve names
  type NoExpand<T> = T extends unknown ? T : never;

  // this type assumes the passed object is entirely optional
  type AtLeast<O extends object, K extends string> = NoExpand<
    O extends unknown
    ? | (K extends keyof O ? { [P in K]: O[P] } & O : O)
      | {[P in keyof O as P extends K ? P : never]-?: O[P]} & O
    : never>;

  type _Strict<U, _U = U> = U extends unknown ? U & OptionalFlat<_Record<Exclude<Keys<_U>, keyof U>, never>> : never;

  export type Strict<U extends object> = ComputeRaw<_Strict<U>>;
  /** End Helper Types for "Merge" **/

  export type Merge<U extends object> = ComputeRaw<_Merge<Strict<U>>>;

  /**
  A [[Boolean]]
  */
  export type Boolean = True | False

  // /**
  // 1
  // */
  export type True = 1

  /**
  0
  */
  export type False = 0

  export type Not<B extends Boolean> = {
    0: 1
    1: 0
  }[B]

  export type Extends<A1 extends any, A2 extends any> = [A1] extends [never]
    ? 0 // anything `never` is false
    : A1 extends A2
    ? 1
    : 0

  export type Has<U extends Union, U1 extends Union> = Not<
    Extends<Exclude<U1, U>, U1>
  >

  export type Or<B1 extends Boolean, B2 extends Boolean> = {
    0: {
      0: 0
      1: 1
    }
    1: {
      0: 1
      1: 1
    }
  }[B1][B2]

  export type Keys<U extends Union> = U extends unknown ? keyof U : never

  type Cast<A, B> = A extends B ? A : B;

  export const type: unique symbol;



  /**
   * Used by group by
   */

  export type GetScalarType<T, O> = O extends object ? {
    [P in keyof T]: P extends keyof O
      ? O[P]
      : never
  } : never

  type FieldPaths<
    T,
    U = Omit<T, '_avg' | '_sum' | '_count' | '_min' | '_max'>
  > = IsObject<T> extends True ? U : T

  type GetHavingFields<T> = {
    [K in keyof T]: Or<
      Or<Extends<'OR', K>, Extends<'AND', K>>,
      Extends<'NOT', K>
    > extends True
      ? // infer is only needed to not hit TS limit
        // based on the brilliant idea of Pierre-Antoine Mills
        // https://github.com/microsoft/TypeScript/issues/30188#issuecomment-478938437
        T[K] extends infer TK
        ? GetHavingFields<UnEnumerate<TK> extends object ? Merge<UnEnumerate<TK>> : never>
        : never
      : {} extends FieldPaths<T[K]>
      ? never
      : K
  }[keyof T]

  /**
   * Convert tuple to union
   */
  type _TupleToUnion<T> = T extends (infer E)[] ? E : never
  type TupleToUnion<K extends readonly any[]> = _TupleToUnion<K>
  type MaybeTupleToUnion<T> = T extends any[] ? TupleToUnion<T> : T

  /**
   * Like `Pick`, but additionally can also accept an array of keys
   */
  type PickEnumerable<T, K extends Enumerable<keyof T> | keyof T> = Prisma__Pick<T, MaybeTupleToUnion<K>>

  /**
   * Exclude all keys with underscores
   */
  type ExcludeUnderscoreKeys<T extends string> = T extends `_${string}` ? never : T


  export type FieldRef<Model, FieldType> = runtime.FieldRef<Model, FieldType>

  type FieldRefInputType<Model, FieldType> = Model extends never ? never : FieldRef<Model, FieldType>


  export const ModelName: {
    Business: 'Business',
    BusinessReview: 'BusinessReview',
    ScrapeJob: 'ScrapeJob',
    User: 'User',
    Timeline: 'Timeline',
    AutosenderConfig: 'AutosenderConfig',
    AutosenderLog: 'AutosenderLog'
  };

  export type ModelName = (typeof ModelName)[keyof typeof ModelName]



  interface TypeMapCb<ClientOptions = {}> extends $Utils.Fn<{extArgs: $Extensions.InternalArgs }, $Utils.Record<string, any>> {
    returns: Prisma.TypeMap<this['params']['extArgs'], ClientOptions extends { omit: infer OmitOptions } ? OmitOptions : {}>
  }

  export type TypeMap<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> = {
    globalOmitOptions: {
      omit: GlobalOmitOptions
    }
    meta: {
      modelProps: "business" | "businessReview" | "scrapeJob" | "user" | "timeline" | "autosenderConfig" | "autosenderLog"
      txIsolationLevel: Prisma.TransactionIsolationLevel
    }
    model: {
      Business: {
        payload: Prisma.$BusinessPayload<ExtArgs>
        fields: Prisma.BusinessFieldRefs
        operations: {
          findUnique: {
            args: Prisma.BusinessFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.BusinessFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          findFirst: {
            args: Prisma.BusinessFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.BusinessFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          findMany: {
            args: Prisma.BusinessFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>[]
          }
          create: {
            args: Prisma.BusinessCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          createMany: {
            args: Prisma.BusinessCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.BusinessCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>[]
          }
          delete: {
            args: Prisma.BusinessDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          update: {
            args: Prisma.BusinessUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          deleteMany: {
            args: Prisma.BusinessDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.BusinessUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.BusinessUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>[]
          }
          upsert: {
            args: Prisma.BusinessUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessPayload>
          }
          aggregate: {
            args: Prisma.BusinessAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateBusiness>
          }
          groupBy: {
            args: Prisma.BusinessGroupByArgs<ExtArgs>
            result: $Utils.Optional<BusinessGroupByOutputType>[]
          }
          count: {
            args: Prisma.BusinessCountArgs<ExtArgs>
            result: $Utils.Optional<BusinessCountAggregateOutputType> | number
          }
        }
      }
      BusinessReview: {
        payload: Prisma.$BusinessReviewPayload<ExtArgs>
        fields: Prisma.BusinessReviewFieldRefs
        operations: {
          findUnique: {
            args: Prisma.BusinessReviewFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.BusinessReviewFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          findFirst: {
            args: Prisma.BusinessReviewFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.BusinessReviewFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          findMany: {
            args: Prisma.BusinessReviewFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>[]
          }
          create: {
            args: Prisma.BusinessReviewCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          createMany: {
            args: Prisma.BusinessReviewCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.BusinessReviewCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>[]
          }
          delete: {
            args: Prisma.BusinessReviewDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          update: {
            args: Prisma.BusinessReviewUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          deleteMany: {
            args: Prisma.BusinessReviewDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.BusinessReviewUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.BusinessReviewUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>[]
          }
          upsert: {
            args: Prisma.BusinessReviewUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$BusinessReviewPayload>
          }
          aggregate: {
            args: Prisma.BusinessReviewAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateBusinessReview>
          }
          groupBy: {
            args: Prisma.BusinessReviewGroupByArgs<ExtArgs>
            result: $Utils.Optional<BusinessReviewGroupByOutputType>[]
          }
          count: {
            args: Prisma.BusinessReviewCountArgs<ExtArgs>
            result: $Utils.Optional<BusinessReviewCountAggregateOutputType> | number
          }
        }
      }
      ScrapeJob: {
        payload: Prisma.$ScrapeJobPayload<ExtArgs>
        fields: Prisma.ScrapeJobFieldRefs
        operations: {
          findUnique: {
            args: Prisma.ScrapeJobFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.ScrapeJobFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          findFirst: {
            args: Prisma.ScrapeJobFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.ScrapeJobFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          findMany: {
            args: Prisma.ScrapeJobFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>[]
          }
          create: {
            args: Prisma.ScrapeJobCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          createMany: {
            args: Prisma.ScrapeJobCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.ScrapeJobCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>[]
          }
          delete: {
            args: Prisma.ScrapeJobDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          update: {
            args: Prisma.ScrapeJobUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          deleteMany: {
            args: Prisma.ScrapeJobDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.ScrapeJobUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.ScrapeJobUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>[]
          }
          upsert: {
            args: Prisma.ScrapeJobUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$ScrapeJobPayload>
          }
          aggregate: {
            args: Prisma.ScrapeJobAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateScrapeJob>
          }
          groupBy: {
            args: Prisma.ScrapeJobGroupByArgs<ExtArgs>
            result: $Utils.Optional<ScrapeJobGroupByOutputType>[]
          }
          count: {
            args: Prisma.ScrapeJobCountArgs<ExtArgs>
            result: $Utils.Optional<ScrapeJobCountAggregateOutputType> | number
          }
        }
      }
      User: {
        payload: Prisma.$UserPayload<ExtArgs>
        fields: Prisma.UserFieldRefs
        operations: {
          findUnique: {
            args: Prisma.UserFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.UserFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          findFirst: {
            args: Prisma.UserFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.UserFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          findMany: {
            args: Prisma.UserFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          create: {
            args: Prisma.UserCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          createMany: {
            args: Prisma.UserCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.UserCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          delete: {
            args: Prisma.UserDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          update: {
            args: Prisma.UserUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          deleteMany: {
            args: Prisma.UserDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.UserUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.UserUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>[]
          }
          upsert: {
            args: Prisma.UserUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$UserPayload>
          }
          aggregate: {
            args: Prisma.UserAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateUser>
          }
          groupBy: {
            args: Prisma.UserGroupByArgs<ExtArgs>
            result: $Utils.Optional<UserGroupByOutputType>[]
          }
          count: {
            args: Prisma.UserCountArgs<ExtArgs>
            result: $Utils.Optional<UserCountAggregateOutputType> | number
          }
        }
      }
      Timeline: {
        payload: Prisma.$TimelinePayload<ExtArgs>
        fields: Prisma.TimelineFieldRefs
        operations: {
          findUnique: {
            args: Prisma.TimelineFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.TimelineFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          findFirst: {
            args: Prisma.TimelineFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.TimelineFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          findMany: {
            args: Prisma.TimelineFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>[]
          }
          create: {
            args: Prisma.TimelineCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          createMany: {
            args: Prisma.TimelineCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.TimelineCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>[]
          }
          delete: {
            args: Prisma.TimelineDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          update: {
            args: Prisma.TimelineUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          deleteMany: {
            args: Prisma.TimelineDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.TimelineUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.TimelineUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>[]
          }
          upsert: {
            args: Prisma.TimelineUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$TimelinePayload>
          }
          aggregate: {
            args: Prisma.TimelineAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateTimeline>
          }
          groupBy: {
            args: Prisma.TimelineGroupByArgs<ExtArgs>
            result: $Utils.Optional<TimelineGroupByOutputType>[]
          }
          count: {
            args: Prisma.TimelineCountArgs<ExtArgs>
            result: $Utils.Optional<TimelineCountAggregateOutputType> | number
          }
        }
      }
      AutosenderConfig: {
        payload: Prisma.$AutosenderConfigPayload<ExtArgs>
        fields: Prisma.AutosenderConfigFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AutosenderConfigFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AutosenderConfigFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          findFirst: {
            args: Prisma.AutosenderConfigFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AutosenderConfigFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          findMany: {
            args: Prisma.AutosenderConfigFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>[]
          }
          create: {
            args: Prisma.AutosenderConfigCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          createMany: {
            args: Prisma.AutosenderConfigCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AutosenderConfigCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>[]
          }
          delete: {
            args: Prisma.AutosenderConfigDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          update: {
            args: Prisma.AutosenderConfigUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          deleteMany: {
            args: Prisma.AutosenderConfigDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AutosenderConfigUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.AutosenderConfigUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>[]
          }
          upsert: {
            args: Prisma.AutosenderConfigUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderConfigPayload>
          }
          aggregate: {
            args: Prisma.AutosenderConfigAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAutosenderConfig>
          }
          groupBy: {
            args: Prisma.AutosenderConfigGroupByArgs<ExtArgs>
            result: $Utils.Optional<AutosenderConfigGroupByOutputType>[]
          }
          count: {
            args: Prisma.AutosenderConfigCountArgs<ExtArgs>
            result: $Utils.Optional<AutosenderConfigCountAggregateOutputType> | number
          }
        }
      }
      AutosenderLog: {
        payload: Prisma.$AutosenderLogPayload<ExtArgs>
        fields: Prisma.AutosenderLogFieldRefs
        operations: {
          findUnique: {
            args: Prisma.AutosenderLogFindUniqueArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload> | null
          }
          findUniqueOrThrow: {
            args: Prisma.AutosenderLogFindUniqueOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          findFirst: {
            args: Prisma.AutosenderLogFindFirstArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload> | null
          }
          findFirstOrThrow: {
            args: Prisma.AutosenderLogFindFirstOrThrowArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          findMany: {
            args: Prisma.AutosenderLogFindManyArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>[]
          }
          create: {
            args: Prisma.AutosenderLogCreateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          createMany: {
            args: Prisma.AutosenderLogCreateManyArgs<ExtArgs>
            result: BatchPayload
          }
          createManyAndReturn: {
            args: Prisma.AutosenderLogCreateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>[]
          }
          delete: {
            args: Prisma.AutosenderLogDeleteArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          update: {
            args: Prisma.AutosenderLogUpdateArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          deleteMany: {
            args: Prisma.AutosenderLogDeleteManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateMany: {
            args: Prisma.AutosenderLogUpdateManyArgs<ExtArgs>
            result: BatchPayload
          }
          updateManyAndReturn: {
            args: Prisma.AutosenderLogUpdateManyAndReturnArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>[]
          }
          upsert: {
            args: Prisma.AutosenderLogUpsertArgs<ExtArgs>
            result: $Utils.PayloadToResult<Prisma.$AutosenderLogPayload>
          }
          aggregate: {
            args: Prisma.AutosenderLogAggregateArgs<ExtArgs>
            result: $Utils.Optional<AggregateAutosenderLog>
          }
          groupBy: {
            args: Prisma.AutosenderLogGroupByArgs<ExtArgs>
            result: $Utils.Optional<AutosenderLogGroupByOutputType>[]
          }
          count: {
            args: Prisma.AutosenderLogCountArgs<ExtArgs>
            result: $Utils.Optional<AutosenderLogCountAggregateOutputType> | number
          }
        }
      }
    }
  } & {
    other: {
      payload: any
      operations: {
        $executeRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $executeRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
        $queryRaw: {
          args: [query: TemplateStringsArray | Prisma.Sql, ...values: any[]],
          result: any
        }
        $queryRawUnsafe: {
          args: [query: string, ...values: any[]],
          result: any
        }
      }
    }
  }
  export const defineExtension: $Extensions.ExtendsHook<"define", Prisma.TypeMapCb, $Extensions.DefaultArgs>
  export type DefaultPrismaClient = PrismaClient
  export type ErrorFormat = 'pretty' | 'colorless' | 'minimal'
  export interface PrismaClientOptions {
    /**
     * @default "colorless"
     */
    errorFormat?: ErrorFormat
    /**
     * @example
     * ```
     * // Shorthand for `emit: 'stdout'`
     * log: ['query', 'info', 'warn', 'error']
     * 
     * // Emit as events only
     * log: [
     *   { emit: 'event', level: 'query' },
     *   { emit: 'event', level: 'info' },
     *   { emit: 'event', level: 'warn' }
     *   { emit: 'event', level: 'error' }
     * ]
     * 
     * / Emit as events and log to stdout
     * og: [
     *  { emit: 'stdout', level: 'query' },
     *  { emit: 'stdout', level: 'info' },
     *  { emit: 'stdout', level: 'warn' }
     *  { emit: 'stdout', level: 'error' }
     * 
     * ```
     * Read more in our [docs](https://pris.ly/d/logging).
     */
    log?: (LogLevel | LogDefinition)[]
    /**
     * The default values for transactionOptions
     * maxWait ?= 2000
     * timeout ?= 5000
     */
    transactionOptions?: {
      maxWait?: number
      timeout?: number
      isolationLevel?: Prisma.TransactionIsolationLevel
    }
    /**
     * Instance of a Driver Adapter, e.g., like one provided by `@prisma/adapter-planetscale`
     */
    adapter?: runtime.SqlDriverAdapterFactory
    /**
     * Prisma Accelerate URL allowing the client to connect through Accelerate instead of a direct database.
     */
    accelerateUrl?: string
    /**
     * Global configuration for omitting model fields by default.
     * 
     * @example
     * ```
     * const prisma = new PrismaClient({
     *   omit: {
     *     user: {
     *       password: true
     *     }
     *   }
     * })
     * ```
     */
    omit?: Prisma.GlobalOmitConfig
    /**
     * SQL commenter plugins that add metadata to SQL queries as comments.
     * Comments follow the sqlcommenter format: https://google.github.io/sqlcommenter/
     * 
     * @example
     * ```
     * const prisma = new PrismaClient({
     *   adapter,
     *   comments: [
     *     traceContext(),
     *     queryInsights(),
     *   ],
     * })
     * ```
     */
    comments?: runtime.SqlCommenterPlugin[]
  }
  export type GlobalOmitConfig = {
    business?: BusinessOmit
    businessReview?: BusinessReviewOmit
    scrapeJob?: ScrapeJobOmit
    user?: UserOmit
    timeline?: TimelineOmit
    autosenderConfig?: AutosenderConfigOmit
    autosenderLog?: AutosenderLogOmit
  }

  /* Types for Logging */
  export type LogLevel = 'info' | 'query' | 'warn' | 'error'
  export type LogDefinition = {
    level: LogLevel
    emit: 'stdout' | 'event'
  }

  export type CheckIsLogLevel<T> = T extends LogLevel ? T : never;

  export type GetLogType<T> = CheckIsLogLevel<
    T extends LogDefinition ? T['level'] : T
  >;

  export type GetEvents<T extends any[]> = T extends Array<LogLevel | LogDefinition>
    ? GetLogType<T[number]>
    : never;

  export type QueryEvent = {
    timestamp: Date
    query: string
    params: string
    duration: number
    target: string
  }

  export type LogEvent = {
    timestamp: Date
    message: string
    target: string
  }
  /* End Types for Logging */


  export type PrismaAction =
    | 'findUnique'
    | 'findUniqueOrThrow'
    | 'findMany'
    | 'findFirst'
    | 'findFirstOrThrow'
    | 'create'
    | 'createMany'
    | 'createManyAndReturn'
    | 'update'
    | 'updateMany'
    | 'updateManyAndReturn'
    | 'upsert'
    | 'delete'
    | 'deleteMany'
    | 'executeRaw'
    | 'queryRaw'
    | 'aggregate'
    | 'count'
    | 'runCommandRaw'
    | 'findRaw'
    | 'groupBy'

  // tested in getLogLevel.test.ts
  export function getLogLevel(log: Array<LogLevel | LogDefinition>): LogLevel | undefined;

  /**
   * `PrismaClient` proxy available in interactive transactions.
   */
  export type TransactionClient = Omit<Prisma.DefaultPrismaClient, runtime.ITXClientDenyList>

  export type Datasource = {
    url?: string
  }

  /**
   * Count Types
   */


  /**
   * Count Type BusinessCountOutputType
   */

  export type BusinessCountOutputType = {
    reviews: number
    timelines: number
    autoLogs: number
  }

  export type BusinessCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    reviews?: boolean | BusinessCountOutputTypeCountReviewsArgs
    timelines?: boolean | BusinessCountOutputTypeCountTimelinesArgs
    autoLogs?: boolean | BusinessCountOutputTypeCountAutoLogsArgs
  }

  // Custom InputTypes
  /**
   * BusinessCountOutputType without action
   */
  export type BusinessCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessCountOutputType
     */
    select?: BusinessCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * BusinessCountOutputType without action
   */
  export type BusinessCountOutputTypeCountReviewsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: BusinessReviewWhereInput
  }

  /**
   * BusinessCountOutputType without action
   */
  export type BusinessCountOutputTypeCountTimelinesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TimelineWhereInput
  }

  /**
   * BusinessCountOutputType without action
   */
  export type BusinessCountOutputTypeCountAutoLogsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AutosenderLogWhereInput
  }


  /**
   * Count Type UserCountOutputType
   */

  export type UserCountOutputType = {
    businesses: number
    jobs: number
    reviews: number
    timelines: number
    autoLogs: number
  }

  export type UserCountOutputTypeSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    businesses?: boolean | UserCountOutputTypeCountBusinessesArgs
    jobs?: boolean | UserCountOutputTypeCountJobsArgs
    reviews?: boolean | UserCountOutputTypeCountReviewsArgs
    timelines?: boolean | UserCountOutputTypeCountTimelinesArgs
    autoLogs?: boolean | UserCountOutputTypeCountAutoLogsArgs
  }

  // Custom InputTypes
  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the UserCountOutputType
     */
    select?: UserCountOutputTypeSelect<ExtArgs> | null
  }

  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeCountBusinessesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: BusinessWhereInput
  }

  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeCountJobsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScrapeJobWhereInput
  }

  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeCountReviewsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: BusinessReviewWhereInput
  }

  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeCountTimelinesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TimelineWhereInput
  }

  /**
   * UserCountOutputType without action
   */
  export type UserCountOutputTypeCountAutoLogsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AutosenderLogWhereInput
  }


  /**
   * Models
   */

  /**
   * Model Business
   */

  export type AggregateBusiness = {
    _count: BusinessCountAggregateOutputType | null
    _avg: BusinessAvgAggregateOutputType | null
    _sum: BusinessSumAggregateOutputType | null
    _min: BusinessMinAggregateOutputType | null
    _max: BusinessMaxAggregateOutputType | null
  }

  export type BusinessAvgAggregateOutputType = {
    id: number | null
    userId: number | null
    rating: number | null
    reviewCount: number | null
    leadValue: number | null
    sentimentScore: number | null
    positiveReviews: number | null
    negativeReviews: number | null
    h1Count: number | null
    seoScore: number | null
    loadTime: number | null
    businessScore: number | null
  }

  export type BusinessSumAggregateOutputType = {
    id: number | null
    userId: number | null
    rating: number | null
    reviewCount: number | null
    leadValue: number | null
    sentimentScore: number | null
    positiveReviews: number | null
    negativeReviews: number | null
    h1Count: number | null
    seoScore: number | null
    loadTime: number | null
    businessScore: number | null
  }

  export type BusinessMinAggregateOutputType = {
    id: number | null
    userId: number | null
    jobId: string | null
    name: string | null
    slug: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    zip: string | null
    country: string | null
    website: string | null
    email: string | null
    rating: number | null
    reviewCount: number | null
    category: string | null
    location: string | null
    source: string | null
    sourceUrl: string | null
    createdAt: Date | null
    fingerprint: string | null
    status: $Enums.BusinessStatus | null
    leadStatus: $Enums.LeadStatus | null
    leadValue: number | null
    priority: string | null
    leadConvertedAt: Date | null
    sentimentScore: number | null
    positiveReviews: number | null
    negativeReviews: number | null
    websiteStatus: string | null
    language: string | null
    techStack: string | null
    hasSSL: boolean | null
    hasTitle: boolean | null
    hasMeta: boolean | null
    h1Count: number | null
    seoScore: number | null
    loadTime: number | null
    businessScore: number | null
    opportunity: string | null
    message: string | null
    isHotLead: boolean | null
    leadReason: string | null
    lastAnalyzedAt: Date | null
    websiteScreenshot: string | null
    screenshotDesktop: string | null
    screenshotTablet: string | null
    screenshotMobile: string | null
    businessType: string | null
    demoUrl: string | null
    messageSent: boolean | null
    lastMessageAt: Date | null
  }

  export type BusinessMaxAggregateOutputType = {
    id: number | null
    userId: number | null
    jobId: string | null
    name: string | null
    slug: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    zip: string | null
    country: string | null
    website: string | null
    email: string | null
    rating: number | null
    reviewCount: number | null
    category: string | null
    location: string | null
    source: string | null
    sourceUrl: string | null
    createdAt: Date | null
    fingerprint: string | null
    status: $Enums.BusinessStatus | null
    leadStatus: $Enums.LeadStatus | null
    leadValue: number | null
    priority: string | null
    leadConvertedAt: Date | null
    sentimentScore: number | null
    positiveReviews: number | null
    negativeReviews: number | null
    websiteStatus: string | null
    language: string | null
    techStack: string | null
    hasSSL: boolean | null
    hasTitle: boolean | null
    hasMeta: boolean | null
    h1Count: number | null
    seoScore: number | null
    loadTime: number | null
    businessScore: number | null
    opportunity: string | null
    message: string | null
    isHotLead: boolean | null
    leadReason: string | null
    lastAnalyzedAt: Date | null
    websiteScreenshot: string | null
    screenshotDesktop: string | null
    screenshotTablet: string | null
    screenshotMobile: string | null
    businessType: string | null
    demoUrl: string | null
    messageSent: boolean | null
    lastMessageAt: Date | null
  }

  export type BusinessCountAggregateOutputType = {
    id: number
    userId: number
    jobId: number
    name: number
    slug: number
    phone: number
    address: number
    city: number
    state: number
    zip: number
    country: number
    website: number
    email: number
    rating: number
    reviewCount: number
    category: number
    location: number
    source: number
    sourceUrl: number
    images: number
    createdAt: number
    fingerprint: number
    status: number
    leadStatus: number
    leadValue: number
    priority: number
    leadConvertedAt: number
    sentimentScore: number
    positiveReviews: number
    negativeReviews: number
    websiteStatus: number
    language: number
    techStack: number
    hasSSL: number
    hasTitle: number
    hasMeta: number
    h1Count: number
    seoScore: number
    loadTime: number
    businessScore: number
    opportunity: number
    message: number
    isHotLead: number
    leadReason: number
    lastAnalyzedAt: number
    websiteScreenshot: number
    screenshotDesktop: number
    screenshotTablet: number
    screenshotMobile: number
    businessType: number
    demoUrl: number
    messageSent: number
    lastMessageAt: number
    _all: number
  }


  export type BusinessAvgAggregateInputType = {
    id?: true
    userId?: true
    rating?: true
    reviewCount?: true
    leadValue?: true
    sentimentScore?: true
    positiveReviews?: true
    negativeReviews?: true
    h1Count?: true
    seoScore?: true
    loadTime?: true
    businessScore?: true
  }

  export type BusinessSumAggregateInputType = {
    id?: true
    userId?: true
    rating?: true
    reviewCount?: true
    leadValue?: true
    sentimentScore?: true
    positiveReviews?: true
    negativeReviews?: true
    h1Count?: true
    seoScore?: true
    loadTime?: true
    businessScore?: true
  }

  export type BusinessMinAggregateInputType = {
    id?: true
    userId?: true
    jobId?: true
    name?: true
    slug?: true
    phone?: true
    address?: true
    city?: true
    state?: true
    zip?: true
    country?: true
    website?: true
    email?: true
    rating?: true
    reviewCount?: true
    category?: true
    location?: true
    source?: true
    sourceUrl?: true
    createdAt?: true
    fingerprint?: true
    status?: true
    leadStatus?: true
    leadValue?: true
    priority?: true
    leadConvertedAt?: true
    sentimentScore?: true
    positiveReviews?: true
    negativeReviews?: true
    websiteStatus?: true
    language?: true
    techStack?: true
    hasSSL?: true
    hasTitle?: true
    hasMeta?: true
    h1Count?: true
    seoScore?: true
    loadTime?: true
    businessScore?: true
    opportunity?: true
    message?: true
    isHotLead?: true
    leadReason?: true
    lastAnalyzedAt?: true
    websiteScreenshot?: true
    screenshotDesktop?: true
    screenshotTablet?: true
    screenshotMobile?: true
    businessType?: true
    demoUrl?: true
    messageSent?: true
    lastMessageAt?: true
  }

  export type BusinessMaxAggregateInputType = {
    id?: true
    userId?: true
    jobId?: true
    name?: true
    slug?: true
    phone?: true
    address?: true
    city?: true
    state?: true
    zip?: true
    country?: true
    website?: true
    email?: true
    rating?: true
    reviewCount?: true
    category?: true
    location?: true
    source?: true
    sourceUrl?: true
    createdAt?: true
    fingerprint?: true
    status?: true
    leadStatus?: true
    leadValue?: true
    priority?: true
    leadConvertedAt?: true
    sentimentScore?: true
    positiveReviews?: true
    negativeReviews?: true
    websiteStatus?: true
    language?: true
    techStack?: true
    hasSSL?: true
    hasTitle?: true
    hasMeta?: true
    h1Count?: true
    seoScore?: true
    loadTime?: true
    businessScore?: true
    opportunity?: true
    message?: true
    isHotLead?: true
    leadReason?: true
    lastAnalyzedAt?: true
    websiteScreenshot?: true
    screenshotDesktop?: true
    screenshotTablet?: true
    screenshotMobile?: true
    businessType?: true
    demoUrl?: true
    messageSent?: true
    lastMessageAt?: true
  }

  export type BusinessCountAggregateInputType = {
    id?: true
    userId?: true
    jobId?: true
    name?: true
    slug?: true
    phone?: true
    address?: true
    city?: true
    state?: true
    zip?: true
    country?: true
    website?: true
    email?: true
    rating?: true
    reviewCount?: true
    category?: true
    location?: true
    source?: true
    sourceUrl?: true
    images?: true
    createdAt?: true
    fingerprint?: true
    status?: true
    leadStatus?: true
    leadValue?: true
    priority?: true
    leadConvertedAt?: true
    sentimentScore?: true
    positiveReviews?: true
    negativeReviews?: true
    websiteStatus?: true
    language?: true
    techStack?: true
    hasSSL?: true
    hasTitle?: true
    hasMeta?: true
    h1Count?: true
    seoScore?: true
    loadTime?: true
    businessScore?: true
    opportunity?: true
    message?: true
    isHotLead?: true
    leadReason?: true
    lastAnalyzedAt?: true
    websiteScreenshot?: true
    screenshotDesktop?: true
    screenshotTablet?: true
    screenshotMobile?: true
    businessType?: true
    demoUrl?: true
    messageSent?: true
    lastMessageAt?: true
    _all?: true
  }

  export type BusinessAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Business to aggregate.
     */
    where?: BusinessWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Businesses to fetch.
     */
    orderBy?: BusinessOrderByWithRelationInput | BusinessOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: BusinessWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Businesses from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Businesses.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Businesses
    **/
    _count?: true | BusinessCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: BusinessAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: BusinessSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: BusinessMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: BusinessMaxAggregateInputType
  }

  export type GetBusinessAggregateType<T extends BusinessAggregateArgs> = {
        [P in keyof T & keyof AggregateBusiness]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateBusiness[P]>
      : GetScalarType<T[P], AggregateBusiness[P]>
  }




  export type BusinessGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: BusinessWhereInput
    orderBy?: BusinessOrderByWithAggregationInput | BusinessOrderByWithAggregationInput[]
    by: BusinessScalarFieldEnum[] | BusinessScalarFieldEnum
    having?: BusinessScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: BusinessCountAggregateInputType | true
    _avg?: BusinessAvgAggregateInputType
    _sum?: BusinessSumAggregateInputType
    _min?: BusinessMinAggregateInputType
    _max?: BusinessMaxAggregateInputType
  }

  export type BusinessGroupByOutputType = {
    id: number
    userId: number
    jobId: string | null
    name: string
    slug: string | null
    phone: string | null
    address: string | null
    city: string | null
    state: string | null
    zip: string | null
    country: string | null
    website: string | null
    email: string | null
    rating: number | null
    reviewCount: number | null
    category: string | null
    location: string | null
    source: string | null
    sourceUrl: string | null
    images: string[]
    createdAt: Date
    fingerprint: string
    status: $Enums.BusinessStatus
    leadStatus: $Enums.LeadStatus | null
    leadValue: number | null
    priority: string | null
    leadConvertedAt: Date | null
    sentimentScore: number | null
    positiveReviews: number | null
    negativeReviews: number | null
    websiteStatus: string | null
    language: string | null
    techStack: string | null
    hasSSL: boolean | null
    hasTitle: boolean | null
    hasMeta: boolean | null
    h1Count: number | null
    seoScore: number | null
    loadTime: number | null
    businessScore: number | null
    opportunity: string | null
    message: string | null
    isHotLead: boolean | null
    leadReason: string | null
    lastAnalyzedAt: Date | null
    websiteScreenshot: string | null
    screenshotDesktop: string | null
    screenshotTablet: string | null
    screenshotMobile: string | null
    businessType: string | null
    demoUrl: string | null
    messageSent: boolean
    lastMessageAt: Date | null
    _count: BusinessCountAggregateOutputType | null
    _avg: BusinessAvgAggregateOutputType | null
    _sum: BusinessSumAggregateOutputType | null
    _min: BusinessMinAggregateOutputType | null
    _max: BusinessMaxAggregateOutputType | null
  }

  type GetBusinessGroupByPayload<T extends BusinessGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<BusinessGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof BusinessGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], BusinessGroupByOutputType[P]>
            : GetScalarType<T[P], BusinessGroupByOutputType[P]>
        }
      >
    >


  export type BusinessSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    jobId?: boolean
    name?: boolean
    slug?: boolean
    phone?: boolean
    address?: boolean
    city?: boolean
    state?: boolean
    zip?: boolean
    country?: boolean
    website?: boolean
    email?: boolean
    rating?: boolean
    reviewCount?: boolean
    category?: boolean
    location?: boolean
    source?: boolean
    sourceUrl?: boolean
    images?: boolean
    createdAt?: boolean
    fingerprint?: boolean
    status?: boolean
    leadStatus?: boolean
    leadValue?: boolean
    priority?: boolean
    leadConvertedAt?: boolean
    sentimentScore?: boolean
    positiveReviews?: boolean
    negativeReviews?: boolean
    websiteStatus?: boolean
    language?: boolean
    techStack?: boolean
    hasSSL?: boolean
    hasTitle?: boolean
    hasMeta?: boolean
    h1Count?: boolean
    seoScore?: boolean
    loadTime?: boolean
    businessScore?: boolean
    opportunity?: boolean
    message?: boolean
    isHotLead?: boolean
    leadReason?: boolean
    lastAnalyzedAt?: boolean
    websiteScreenshot?: boolean
    screenshotDesktop?: boolean
    screenshotTablet?: boolean
    screenshotMobile?: boolean
    businessType?: boolean
    demoUrl?: boolean
    messageSent?: boolean
    lastMessageAt?: boolean
    reviews?: boolean | Business$reviewsArgs<ExtArgs>
    timelines?: boolean | Business$timelinesArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
    autoLogs?: boolean | Business$autoLogsArgs<ExtArgs>
    _count?: boolean | BusinessCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["business"]>

  export type BusinessSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    jobId?: boolean
    name?: boolean
    slug?: boolean
    phone?: boolean
    address?: boolean
    city?: boolean
    state?: boolean
    zip?: boolean
    country?: boolean
    website?: boolean
    email?: boolean
    rating?: boolean
    reviewCount?: boolean
    category?: boolean
    location?: boolean
    source?: boolean
    sourceUrl?: boolean
    images?: boolean
    createdAt?: boolean
    fingerprint?: boolean
    status?: boolean
    leadStatus?: boolean
    leadValue?: boolean
    priority?: boolean
    leadConvertedAt?: boolean
    sentimentScore?: boolean
    positiveReviews?: boolean
    negativeReviews?: boolean
    websiteStatus?: boolean
    language?: boolean
    techStack?: boolean
    hasSSL?: boolean
    hasTitle?: boolean
    hasMeta?: boolean
    h1Count?: boolean
    seoScore?: boolean
    loadTime?: boolean
    businessScore?: boolean
    opportunity?: boolean
    message?: boolean
    isHotLead?: boolean
    leadReason?: boolean
    lastAnalyzedAt?: boolean
    websiteScreenshot?: boolean
    screenshotDesktop?: boolean
    screenshotTablet?: boolean
    screenshotMobile?: boolean
    businessType?: boolean
    demoUrl?: boolean
    messageSent?: boolean
    lastMessageAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["business"]>

  export type BusinessSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    jobId?: boolean
    name?: boolean
    slug?: boolean
    phone?: boolean
    address?: boolean
    city?: boolean
    state?: boolean
    zip?: boolean
    country?: boolean
    website?: boolean
    email?: boolean
    rating?: boolean
    reviewCount?: boolean
    category?: boolean
    location?: boolean
    source?: boolean
    sourceUrl?: boolean
    images?: boolean
    createdAt?: boolean
    fingerprint?: boolean
    status?: boolean
    leadStatus?: boolean
    leadValue?: boolean
    priority?: boolean
    leadConvertedAt?: boolean
    sentimentScore?: boolean
    positiveReviews?: boolean
    negativeReviews?: boolean
    websiteStatus?: boolean
    language?: boolean
    techStack?: boolean
    hasSSL?: boolean
    hasTitle?: boolean
    hasMeta?: boolean
    h1Count?: boolean
    seoScore?: boolean
    loadTime?: boolean
    businessScore?: boolean
    opportunity?: boolean
    message?: boolean
    isHotLead?: boolean
    leadReason?: boolean
    lastAnalyzedAt?: boolean
    websiteScreenshot?: boolean
    screenshotDesktop?: boolean
    screenshotTablet?: boolean
    screenshotMobile?: boolean
    businessType?: boolean
    demoUrl?: boolean
    messageSent?: boolean
    lastMessageAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["business"]>

  export type BusinessSelectScalar = {
    id?: boolean
    userId?: boolean
    jobId?: boolean
    name?: boolean
    slug?: boolean
    phone?: boolean
    address?: boolean
    city?: boolean
    state?: boolean
    zip?: boolean
    country?: boolean
    website?: boolean
    email?: boolean
    rating?: boolean
    reviewCount?: boolean
    category?: boolean
    location?: boolean
    source?: boolean
    sourceUrl?: boolean
    images?: boolean
    createdAt?: boolean
    fingerprint?: boolean
    status?: boolean
    leadStatus?: boolean
    leadValue?: boolean
    priority?: boolean
    leadConvertedAt?: boolean
    sentimentScore?: boolean
    positiveReviews?: boolean
    negativeReviews?: boolean
    websiteStatus?: boolean
    language?: boolean
    techStack?: boolean
    hasSSL?: boolean
    hasTitle?: boolean
    hasMeta?: boolean
    h1Count?: boolean
    seoScore?: boolean
    loadTime?: boolean
    businessScore?: boolean
    opportunity?: boolean
    message?: boolean
    isHotLead?: boolean
    leadReason?: boolean
    lastAnalyzedAt?: boolean
    websiteScreenshot?: boolean
    screenshotDesktop?: boolean
    screenshotTablet?: boolean
    screenshotMobile?: boolean
    businessType?: boolean
    demoUrl?: boolean
    messageSent?: boolean
    lastMessageAt?: boolean
  }

  export type BusinessOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "jobId" | "name" | "slug" | "phone" | "address" | "city" | "state" | "zip" | "country" | "website" | "email" | "rating" | "reviewCount" | "category" | "location" | "source" | "sourceUrl" | "images" | "createdAt" | "fingerprint" | "status" | "leadStatus" | "leadValue" | "priority" | "leadConvertedAt" | "sentimentScore" | "positiveReviews" | "negativeReviews" | "websiteStatus" | "language" | "techStack" | "hasSSL" | "hasTitle" | "hasMeta" | "h1Count" | "seoScore" | "loadTime" | "businessScore" | "opportunity" | "message" | "isHotLead" | "leadReason" | "lastAnalyzedAt" | "websiteScreenshot" | "screenshotDesktop" | "screenshotTablet" | "screenshotMobile" | "businessType" | "demoUrl" | "messageSent" | "lastMessageAt", ExtArgs["result"]["business"]>
  export type BusinessInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    reviews?: boolean | Business$reviewsArgs<ExtArgs>
    timelines?: boolean | Business$timelinesArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
    autoLogs?: boolean | Business$autoLogsArgs<ExtArgs>
    _count?: boolean | BusinessCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type BusinessIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type BusinessIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $BusinessPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Business"
    objects: {
      reviews: Prisma.$BusinessReviewPayload<ExtArgs>[]
      timelines: Prisma.$TimelinePayload<ExtArgs>[]
      user: Prisma.$UserPayload<ExtArgs>
      autoLogs: Prisma.$AutosenderLogPayload<ExtArgs>[]
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      userId: number
      jobId: string | null
      name: string
      slug: string | null
      phone: string | null
      address: string | null
      city: string | null
      state: string | null
      zip: string | null
      country: string | null
      website: string | null
      email: string | null
      rating: number | null
      reviewCount: number | null
      category: string | null
      location: string | null
      source: string | null
      sourceUrl: string | null
      images: string[]
      createdAt: Date
      fingerprint: string
      status: $Enums.BusinessStatus
      leadStatus: $Enums.LeadStatus | null
      leadValue: number | null
      priority: string | null
      leadConvertedAt: Date | null
      sentimentScore: number | null
      positiveReviews: number | null
      negativeReviews: number | null
      websiteStatus: string | null
      language: string | null
      techStack: string | null
      hasSSL: boolean | null
      hasTitle: boolean | null
      hasMeta: boolean | null
      h1Count: number | null
      seoScore: number | null
      loadTime: number | null
      businessScore: number | null
      opportunity: string | null
      message: string | null
      isHotLead: boolean | null
      leadReason: string | null
      lastAnalyzedAt: Date | null
      websiteScreenshot: string | null
      screenshotDesktop: string | null
      screenshotTablet: string | null
      screenshotMobile: string | null
      businessType: string | null
      demoUrl: string | null
      messageSent: boolean
      lastMessageAt: Date | null
    }, ExtArgs["result"]["business"]>
    composites: {}
  }

  type BusinessGetPayload<S extends boolean | null | undefined | BusinessDefaultArgs> = $Result.GetResult<Prisma.$BusinessPayload, S>

  type BusinessCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<BusinessFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: BusinessCountAggregateInputType | true
    }

  export interface BusinessDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Business'], meta: { name: 'Business' } }
    /**
     * Find zero or one Business that matches the filter.
     * @param {BusinessFindUniqueArgs} args - Arguments to find a Business
     * @example
     * // Get one Business
     * const business = await prisma.business.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends BusinessFindUniqueArgs>(args: SelectSubset<T, BusinessFindUniqueArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Business that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {BusinessFindUniqueOrThrowArgs} args - Arguments to find a Business
     * @example
     * // Get one Business
     * const business = await prisma.business.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends BusinessFindUniqueOrThrowArgs>(args: SelectSubset<T, BusinessFindUniqueOrThrowArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Business that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessFindFirstArgs} args - Arguments to find a Business
     * @example
     * // Get one Business
     * const business = await prisma.business.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends BusinessFindFirstArgs>(args?: SelectSubset<T, BusinessFindFirstArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Business that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessFindFirstOrThrowArgs} args - Arguments to find a Business
     * @example
     * // Get one Business
     * const business = await prisma.business.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends BusinessFindFirstOrThrowArgs>(args?: SelectSubset<T, BusinessFindFirstOrThrowArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Businesses that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Businesses
     * const businesses = await prisma.business.findMany()
     * 
     * // Get first 10 Businesses
     * const businesses = await prisma.business.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const businessWithIdOnly = await prisma.business.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends BusinessFindManyArgs>(args?: SelectSubset<T, BusinessFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Business.
     * @param {BusinessCreateArgs} args - Arguments to create a Business.
     * @example
     * // Create one Business
     * const Business = await prisma.business.create({
     *   data: {
     *     // ... data to create a Business
     *   }
     * })
     * 
     */
    create<T extends BusinessCreateArgs>(args: SelectSubset<T, BusinessCreateArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Businesses.
     * @param {BusinessCreateManyArgs} args - Arguments to create many Businesses.
     * @example
     * // Create many Businesses
     * const business = await prisma.business.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends BusinessCreateManyArgs>(args?: SelectSubset<T, BusinessCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Businesses and returns the data saved in the database.
     * @param {BusinessCreateManyAndReturnArgs} args - Arguments to create many Businesses.
     * @example
     * // Create many Businesses
     * const business = await prisma.business.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Businesses and only return the `id`
     * const businessWithIdOnly = await prisma.business.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends BusinessCreateManyAndReturnArgs>(args?: SelectSubset<T, BusinessCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Business.
     * @param {BusinessDeleteArgs} args - Arguments to delete one Business.
     * @example
     * // Delete one Business
     * const Business = await prisma.business.delete({
     *   where: {
     *     // ... filter to delete one Business
     *   }
     * })
     * 
     */
    delete<T extends BusinessDeleteArgs>(args: SelectSubset<T, BusinessDeleteArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Business.
     * @param {BusinessUpdateArgs} args - Arguments to update one Business.
     * @example
     * // Update one Business
     * const business = await prisma.business.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends BusinessUpdateArgs>(args: SelectSubset<T, BusinessUpdateArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Businesses.
     * @param {BusinessDeleteManyArgs} args - Arguments to filter Businesses to delete.
     * @example
     * // Delete a few Businesses
     * const { count } = await prisma.business.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends BusinessDeleteManyArgs>(args?: SelectSubset<T, BusinessDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Businesses.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Businesses
     * const business = await prisma.business.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends BusinessUpdateManyArgs>(args: SelectSubset<T, BusinessUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Businesses and returns the data updated in the database.
     * @param {BusinessUpdateManyAndReturnArgs} args - Arguments to update many Businesses.
     * @example
     * // Update many Businesses
     * const business = await prisma.business.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Businesses and only return the `id`
     * const businessWithIdOnly = await prisma.business.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends BusinessUpdateManyAndReturnArgs>(args: SelectSubset<T, BusinessUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Business.
     * @param {BusinessUpsertArgs} args - Arguments to update or create a Business.
     * @example
     * // Update or create a Business
     * const business = await prisma.business.upsert({
     *   create: {
     *     // ... data to create a Business
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Business we want to update
     *   }
     * })
     */
    upsert<T extends BusinessUpsertArgs>(args: SelectSubset<T, BusinessUpsertArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Businesses.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessCountArgs} args - Arguments to filter Businesses to count.
     * @example
     * // Count the number of Businesses
     * const count = await prisma.business.count({
     *   where: {
     *     // ... the filter for the Businesses we want to count
     *   }
     * })
    **/
    count<T extends BusinessCountArgs>(
      args?: Subset<T, BusinessCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], BusinessCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Business.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends BusinessAggregateArgs>(args: Subset<T, BusinessAggregateArgs>): Prisma.PrismaPromise<GetBusinessAggregateType<T>>

    /**
     * Group by Business.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends BusinessGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: BusinessGroupByArgs['orderBy'] }
        : { orderBy?: BusinessGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, BusinessGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetBusinessGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Business model
   */
  readonly fields: BusinessFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Business.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__BusinessClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    reviews<T extends Business$reviewsArgs<ExtArgs> = {}>(args?: Subset<T, Business$reviewsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    timelines<T extends Business$timelinesArgs<ExtArgs> = {}>(args?: Subset<T, Business$timelinesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    autoLogs<T extends Business$autoLogsArgs<ExtArgs> = {}>(args?: Subset<T, Business$autoLogsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Business model
   */
  interface BusinessFieldRefs {
    readonly id: FieldRef<"Business", 'Int'>
    readonly userId: FieldRef<"Business", 'Int'>
    readonly jobId: FieldRef<"Business", 'String'>
    readonly name: FieldRef<"Business", 'String'>
    readonly slug: FieldRef<"Business", 'String'>
    readonly phone: FieldRef<"Business", 'String'>
    readonly address: FieldRef<"Business", 'String'>
    readonly city: FieldRef<"Business", 'String'>
    readonly state: FieldRef<"Business", 'String'>
    readonly zip: FieldRef<"Business", 'String'>
    readonly country: FieldRef<"Business", 'String'>
    readonly website: FieldRef<"Business", 'String'>
    readonly email: FieldRef<"Business", 'String'>
    readonly rating: FieldRef<"Business", 'Float'>
    readonly reviewCount: FieldRef<"Business", 'Int'>
    readonly category: FieldRef<"Business", 'String'>
    readonly location: FieldRef<"Business", 'String'>
    readonly source: FieldRef<"Business", 'String'>
    readonly sourceUrl: FieldRef<"Business", 'String'>
    readonly images: FieldRef<"Business", 'String[]'>
    readonly createdAt: FieldRef<"Business", 'DateTime'>
    readonly fingerprint: FieldRef<"Business", 'String'>
    readonly status: FieldRef<"Business", 'BusinessStatus'>
    readonly leadStatus: FieldRef<"Business", 'LeadStatus'>
    readonly leadValue: FieldRef<"Business", 'Float'>
    readonly priority: FieldRef<"Business", 'String'>
    readonly leadConvertedAt: FieldRef<"Business", 'DateTime'>
    readonly sentimentScore: FieldRef<"Business", 'Float'>
    readonly positiveReviews: FieldRef<"Business", 'Int'>
    readonly negativeReviews: FieldRef<"Business", 'Int'>
    readonly websiteStatus: FieldRef<"Business", 'String'>
    readonly language: FieldRef<"Business", 'String'>
    readonly techStack: FieldRef<"Business", 'String'>
    readonly hasSSL: FieldRef<"Business", 'Boolean'>
    readonly hasTitle: FieldRef<"Business", 'Boolean'>
    readonly hasMeta: FieldRef<"Business", 'Boolean'>
    readonly h1Count: FieldRef<"Business", 'Int'>
    readonly seoScore: FieldRef<"Business", 'Int'>
    readonly loadTime: FieldRef<"Business", 'Float'>
    readonly businessScore: FieldRef<"Business", 'Int'>
    readonly opportunity: FieldRef<"Business", 'String'>
    readonly message: FieldRef<"Business", 'String'>
    readonly isHotLead: FieldRef<"Business", 'Boolean'>
    readonly leadReason: FieldRef<"Business", 'String'>
    readonly lastAnalyzedAt: FieldRef<"Business", 'DateTime'>
    readonly websiteScreenshot: FieldRef<"Business", 'String'>
    readonly screenshotDesktop: FieldRef<"Business", 'String'>
    readonly screenshotTablet: FieldRef<"Business", 'String'>
    readonly screenshotMobile: FieldRef<"Business", 'String'>
    readonly businessType: FieldRef<"Business", 'String'>
    readonly demoUrl: FieldRef<"Business", 'String'>
    readonly messageSent: FieldRef<"Business", 'Boolean'>
    readonly lastMessageAt: FieldRef<"Business", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * Business findUnique
   */
  export type BusinessFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter, which Business to fetch.
     */
    where: BusinessWhereUniqueInput
  }

  /**
   * Business findUniqueOrThrow
   */
  export type BusinessFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter, which Business to fetch.
     */
    where: BusinessWhereUniqueInput
  }

  /**
   * Business findFirst
   */
  export type BusinessFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter, which Business to fetch.
     */
    where?: BusinessWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Businesses to fetch.
     */
    orderBy?: BusinessOrderByWithRelationInput | BusinessOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Businesses.
     */
    cursor?: BusinessWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Businesses from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Businesses.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Businesses.
     */
    distinct?: BusinessScalarFieldEnum | BusinessScalarFieldEnum[]
  }

  /**
   * Business findFirstOrThrow
   */
  export type BusinessFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter, which Business to fetch.
     */
    where?: BusinessWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Businesses to fetch.
     */
    orderBy?: BusinessOrderByWithRelationInput | BusinessOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Businesses.
     */
    cursor?: BusinessWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Businesses from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Businesses.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Businesses.
     */
    distinct?: BusinessScalarFieldEnum | BusinessScalarFieldEnum[]
  }

  /**
   * Business findMany
   */
  export type BusinessFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter, which Businesses to fetch.
     */
    where?: BusinessWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Businesses to fetch.
     */
    orderBy?: BusinessOrderByWithRelationInput | BusinessOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Businesses.
     */
    cursor?: BusinessWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Businesses from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Businesses.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Businesses.
     */
    distinct?: BusinessScalarFieldEnum | BusinessScalarFieldEnum[]
  }

  /**
   * Business create
   */
  export type BusinessCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * The data needed to create a Business.
     */
    data: XOR<BusinessCreateInput, BusinessUncheckedCreateInput>
  }

  /**
   * Business createMany
   */
  export type BusinessCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Businesses.
     */
    data: BusinessCreateManyInput | BusinessCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Business createManyAndReturn
   */
  export type BusinessCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * The data used to create many Businesses.
     */
    data: BusinessCreateManyInput | BusinessCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Business update
   */
  export type BusinessUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * The data needed to update a Business.
     */
    data: XOR<BusinessUpdateInput, BusinessUncheckedUpdateInput>
    /**
     * Choose, which Business to update.
     */
    where: BusinessWhereUniqueInput
  }

  /**
   * Business updateMany
   */
  export type BusinessUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Businesses.
     */
    data: XOR<BusinessUpdateManyMutationInput, BusinessUncheckedUpdateManyInput>
    /**
     * Filter which Businesses to update
     */
    where?: BusinessWhereInput
    /**
     * Limit how many Businesses to update.
     */
    limit?: number
  }

  /**
   * Business updateManyAndReturn
   */
  export type BusinessUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * The data used to update Businesses.
     */
    data: XOR<BusinessUpdateManyMutationInput, BusinessUncheckedUpdateManyInput>
    /**
     * Filter which Businesses to update
     */
    where?: BusinessWhereInput
    /**
     * Limit how many Businesses to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * Business upsert
   */
  export type BusinessUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * The filter to search for the Business to update in case it exists.
     */
    where: BusinessWhereUniqueInput
    /**
     * In case the Business found by the `where` argument doesn't exist, create a new Business with this data.
     */
    create: XOR<BusinessCreateInput, BusinessUncheckedCreateInput>
    /**
     * In case the Business was found with the provided `where` argument, update it with this data.
     */
    update: XOR<BusinessUpdateInput, BusinessUncheckedUpdateInput>
  }

  /**
   * Business delete
   */
  export type BusinessDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    /**
     * Filter which Business to delete.
     */
    where: BusinessWhereUniqueInput
  }

  /**
   * Business deleteMany
   */
  export type BusinessDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Businesses to delete
     */
    where?: BusinessWhereInput
    /**
     * Limit how many Businesses to delete.
     */
    limit?: number
  }

  /**
   * Business.reviews
   */
  export type Business$reviewsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    where?: BusinessReviewWhereInput
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    cursor?: BusinessReviewWhereUniqueInput
    take?: number
    skip?: number
    distinct?: BusinessReviewScalarFieldEnum | BusinessReviewScalarFieldEnum[]
  }

  /**
   * Business.timelines
   */
  export type Business$timelinesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    where?: TimelineWhereInput
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    cursor?: TimelineWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TimelineScalarFieldEnum | TimelineScalarFieldEnum[]
  }

  /**
   * Business.autoLogs
   */
  export type Business$autoLogsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    where?: AutosenderLogWhereInput
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    cursor?: AutosenderLogWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AutosenderLogScalarFieldEnum | AutosenderLogScalarFieldEnum[]
  }

  /**
   * Business without action
   */
  export type BusinessDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
  }


  /**
   * Model BusinessReview
   */

  export type AggregateBusinessReview = {
    _count: BusinessReviewCountAggregateOutputType | null
    _avg: BusinessReviewAvgAggregateOutputType | null
    _sum: BusinessReviewSumAggregateOutputType | null
    _min: BusinessReviewMinAggregateOutputType | null
    _max: BusinessReviewMaxAggregateOutputType | null
  }

  export type BusinessReviewAvgAggregateOutputType = {
    id: number | null
    userId: number | null
    businessId: number | null
    rating: number | null
  }

  export type BusinessReviewSumAggregateOutputType = {
    id: number | null
    userId: number | null
    businessId: number | null
    rating: number | null
  }

  export type BusinessReviewMinAggregateOutputType = {
    id: number | null
    userId: number | null
    businessId: number | null
    reviewerName: string | null
    reviewerImage: string | null
    rating: number | null
    reviewText: string | null
    reviewDate: string | null
    profileLink: string | null
    source: string | null
    createdAt: Date | null
  }

  export type BusinessReviewMaxAggregateOutputType = {
    id: number | null
    userId: number | null
    businessId: number | null
    reviewerName: string | null
    reviewerImage: string | null
    rating: number | null
    reviewText: string | null
    reviewDate: string | null
    profileLink: string | null
    source: string | null
    createdAt: Date | null
  }

  export type BusinessReviewCountAggregateOutputType = {
    id: number
    userId: number
    businessId: number
    reviewerName: number
    reviewerImage: number
    rating: number
    reviewText: number
    reviewDate: number
    profileLink: number
    source: number
    images: number
    createdAt: number
    _all: number
  }


  export type BusinessReviewAvgAggregateInputType = {
    id?: true
    userId?: true
    businessId?: true
    rating?: true
  }

  export type BusinessReviewSumAggregateInputType = {
    id?: true
    userId?: true
    businessId?: true
    rating?: true
  }

  export type BusinessReviewMinAggregateInputType = {
    id?: true
    userId?: true
    businessId?: true
    reviewerName?: true
    reviewerImage?: true
    rating?: true
    reviewText?: true
    reviewDate?: true
    profileLink?: true
    source?: true
    createdAt?: true
  }

  export type BusinessReviewMaxAggregateInputType = {
    id?: true
    userId?: true
    businessId?: true
    reviewerName?: true
    reviewerImage?: true
    rating?: true
    reviewText?: true
    reviewDate?: true
    profileLink?: true
    source?: true
    createdAt?: true
  }

  export type BusinessReviewCountAggregateInputType = {
    id?: true
    userId?: true
    businessId?: true
    reviewerName?: true
    reviewerImage?: true
    rating?: true
    reviewText?: true
    reviewDate?: true
    profileLink?: true
    source?: true
    images?: true
    createdAt?: true
    _all?: true
  }

  export type BusinessReviewAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which BusinessReview to aggregate.
     */
    where?: BusinessReviewWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of BusinessReviews to fetch.
     */
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: BusinessReviewWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` BusinessReviews from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` BusinessReviews.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned BusinessReviews
    **/
    _count?: true | BusinessReviewCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: BusinessReviewAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: BusinessReviewSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: BusinessReviewMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: BusinessReviewMaxAggregateInputType
  }

  export type GetBusinessReviewAggregateType<T extends BusinessReviewAggregateArgs> = {
        [P in keyof T & keyof AggregateBusinessReview]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateBusinessReview[P]>
      : GetScalarType<T[P], AggregateBusinessReview[P]>
  }




  export type BusinessReviewGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: BusinessReviewWhereInput
    orderBy?: BusinessReviewOrderByWithAggregationInput | BusinessReviewOrderByWithAggregationInput[]
    by: BusinessReviewScalarFieldEnum[] | BusinessReviewScalarFieldEnum
    having?: BusinessReviewScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: BusinessReviewCountAggregateInputType | true
    _avg?: BusinessReviewAvgAggregateInputType
    _sum?: BusinessReviewSumAggregateInputType
    _min?: BusinessReviewMinAggregateInputType
    _max?: BusinessReviewMaxAggregateInputType
  }

  export type BusinessReviewGroupByOutputType = {
    id: number
    userId: number | null
    businessId: number
    reviewerName: string | null
    reviewerImage: string | null
    rating: number | null
    reviewText: string | null
    reviewDate: string | null
    profileLink: string | null
    source: string | null
    images: string[]
    createdAt: Date
    _count: BusinessReviewCountAggregateOutputType | null
    _avg: BusinessReviewAvgAggregateOutputType | null
    _sum: BusinessReviewSumAggregateOutputType | null
    _min: BusinessReviewMinAggregateOutputType | null
    _max: BusinessReviewMaxAggregateOutputType | null
  }

  type GetBusinessReviewGroupByPayload<T extends BusinessReviewGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<BusinessReviewGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof BusinessReviewGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], BusinessReviewGroupByOutputType[P]>
            : GetScalarType<T[P], BusinessReviewGroupByOutputType[P]>
        }
      >
    >


  export type BusinessReviewSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    businessId?: boolean
    reviewerName?: boolean
    reviewerImage?: boolean
    rating?: boolean
    reviewText?: boolean
    reviewDate?: boolean
    profileLink?: boolean
    source?: boolean
    images?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }, ExtArgs["result"]["businessReview"]>

  export type BusinessReviewSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    businessId?: boolean
    reviewerName?: boolean
    reviewerImage?: boolean
    rating?: boolean
    reviewText?: boolean
    reviewDate?: boolean
    profileLink?: boolean
    source?: boolean
    images?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }, ExtArgs["result"]["businessReview"]>

  export type BusinessReviewSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    businessId?: boolean
    reviewerName?: boolean
    reviewerImage?: boolean
    rating?: boolean
    reviewText?: boolean
    reviewDate?: boolean
    profileLink?: boolean
    source?: boolean
    images?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }, ExtArgs["result"]["businessReview"]>

  export type BusinessReviewSelectScalar = {
    id?: boolean
    userId?: boolean
    businessId?: boolean
    reviewerName?: boolean
    reviewerImage?: boolean
    rating?: boolean
    reviewText?: boolean
    reviewDate?: boolean
    profileLink?: boolean
    source?: boolean
    images?: boolean
    createdAt?: boolean
  }

  export type BusinessReviewOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "businessId" | "reviewerName" | "reviewerImage" | "rating" | "reviewText" | "reviewDate" | "profileLink" | "source" | "images" | "createdAt", ExtArgs["result"]["businessReview"]>
  export type BusinessReviewInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }
  export type BusinessReviewIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }
  export type BusinessReviewIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | BusinessReview$userArgs<ExtArgs>
  }

  export type $BusinessReviewPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "BusinessReview"
    objects: {
      business: Prisma.$BusinessPayload<ExtArgs>
      user: Prisma.$UserPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      userId: number | null
      businessId: number
      reviewerName: string | null
      reviewerImage: string | null
      rating: number | null
      reviewText: string | null
      reviewDate: string | null
      profileLink: string | null
      source: string | null
      images: string[]
      createdAt: Date
    }, ExtArgs["result"]["businessReview"]>
    composites: {}
  }

  type BusinessReviewGetPayload<S extends boolean | null | undefined | BusinessReviewDefaultArgs> = $Result.GetResult<Prisma.$BusinessReviewPayload, S>

  type BusinessReviewCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<BusinessReviewFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: BusinessReviewCountAggregateInputType | true
    }

  export interface BusinessReviewDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['BusinessReview'], meta: { name: 'BusinessReview' } }
    /**
     * Find zero or one BusinessReview that matches the filter.
     * @param {BusinessReviewFindUniqueArgs} args - Arguments to find a BusinessReview
     * @example
     * // Get one BusinessReview
     * const businessReview = await prisma.businessReview.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends BusinessReviewFindUniqueArgs>(args: SelectSubset<T, BusinessReviewFindUniqueArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one BusinessReview that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {BusinessReviewFindUniqueOrThrowArgs} args - Arguments to find a BusinessReview
     * @example
     * // Get one BusinessReview
     * const businessReview = await prisma.businessReview.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends BusinessReviewFindUniqueOrThrowArgs>(args: SelectSubset<T, BusinessReviewFindUniqueOrThrowArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first BusinessReview that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewFindFirstArgs} args - Arguments to find a BusinessReview
     * @example
     * // Get one BusinessReview
     * const businessReview = await prisma.businessReview.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends BusinessReviewFindFirstArgs>(args?: SelectSubset<T, BusinessReviewFindFirstArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first BusinessReview that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewFindFirstOrThrowArgs} args - Arguments to find a BusinessReview
     * @example
     * // Get one BusinessReview
     * const businessReview = await prisma.businessReview.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends BusinessReviewFindFirstOrThrowArgs>(args?: SelectSubset<T, BusinessReviewFindFirstOrThrowArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more BusinessReviews that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all BusinessReviews
     * const businessReviews = await prisma.businessReview.findMany()
     * 
     * // Get first 10 BusinessReviews
     * const businessReviews = await prisma.businessReview.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const businessReviewWithIdOnly = await prisma.businessReview.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends BusinessReviewFindManyArgs>(args?: SelectSubset<T, BusinessReviewFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a BusinessReview.
     * @param {BusinessReviewCreateArgs} args - Arguments to create a BusinessReview.
     * @example
     * // Create one BusinessReview
     * const BusinessReview = await prisma.businessReview.create({
     *   data: {
     *     // ... data to create a BusinessReview
     *   }
     * })
     * 
     */
    create<T extends BusinessReviewCreateArgs>(args: SelectSubset<T, BusinessReviewCreateArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many BusinessReviews.
     * @param {BusinessReviewCreateManyArgs} args - Arguments to create many BusinessReviews.
     * @example
     * // Create many BusinessReviews
     * const businessReview = await prisma.businessReview.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends BusinessReviewCreateManyArgs>(args?: SelectSubset<T, BusinessReviewCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many BusinessReviews and returns the data saved in the database.
     * @param {BusinessReviewCreateManyAndReturnArgs} args - Arguments to create many BusinessReviews.
     * @example
     * // Create many BusinessReviews
     * const businessReview = await prisma.businessReview.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many BusinessReviews and only return the `id`
     * const businessReviewWithIdOnly = await prisma.businessReview.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends BusinessReviewCreateManyAndReturnArgs>(args?: SelectSubset<T, BusinessReviewCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a BusinessReview.
     * @param {BusinessReviewDeleteArgs} args - Arguments to delete one BusinessReview.
     * @example
     * // Delete one BusinessReview
     * const BusinessReview = await prisma.businessReview.delete({
     *   where: {
     *     // ... filter to delete one BusinessReview
     *   }
     * })
     * 
     */
    delete<T extends BusinessReviewDeleteArgs>(args: SelectSubset<T, BusinessReviewDeleteArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one BusinessReview.
     * @param {BusinessReviewUpdateArgs} args - Arguments to update one BusinessReview.
     * @example
     * // Update one BusinessReview
     * const businessReview = await prisma.businessReview.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends BusinessReviewUpdateArgs>(args: SelectSubset<T, BusinessReviewUpdateArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more BusinessReviews.
     * @param {BusinessReviewDeleteManyArgs} args - Arguments to filter BusinessReviews to delete.
     * @example
     * // Delete a few BusinessReviews
     * const { count } = await prisma.businessReview.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends BusinessReviewDeleteManyArgs>(args?: SelectSubset<T, BusinessReviewDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more BusinessReviews.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many BusinessReviews
     * const businessReview = await prisma.businessReview.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends BusinessReviewUpdateManyArgs>(args: SelectSubset<T, BusinessReviewUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more BusinessReviews and returns the data updated in the database.
     * @param {BusinessReviewUpdateManyAndReturnArgs} args - Arguments to update many BusinessReviews.
     * @example
     * // Update many BusinessReviews
     * const businessReview = await prisma.businessReview.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more BusinessReviews and only return the `id`
     * const businessReviewWithIdOnly = await prisma.businessReview.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends BusinessReviewUpdateManyAndReturnArgs>(args: SelectSubset<T, BusinessReviewUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one BusinessReview.
     * @param {BusinessReviewUpsertArgs} args - Arguments to update or create a BusinessReview.
     * @example
     * // Update or create a BusinessReview
     * const businessReview = await prisma.businessReview.upsert({
     *   create: {
     *     // ... data to create a BusinessReview
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the BusinessReview we want to update
     *   }
     * })
     */
    upsert<T extends BusinessReviewUpsertArgs>(args: SelectSubset<T, BusinessReviewUpsertArgs<ExtArgs>>): Prisma__BusinessReviewClient<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of BusinessReviews.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewCountArgs} args - Arguments to filter BusinessReviews to count.
     * @example
     * // Count the number of BusinessReviews
     * const count = await prisma.businessReview.count({
     *   where: {
     *     // ... the filter for the BusinessReviews we want to count
     *   }
     * })
    **/
    count<T extends BusinessReviewCountArgs>(
      args?: Subset<T, BusinessReviewCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], BusinessReviewCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a BusinessReview.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends BusinessReviewAggregateArgs>(args: Subset<T, BusinessReviewAggregateArgs>): Prisma.PrismaPromise<GetBusinessReviewAggregateType<T>>

    /**
     * Group by BusinessReview.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {BusinessReviewGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends BusinessReviewGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: BusinessReviewGroupByArgs['orderBy'] }
        : { orderBy?: BusinessReviewGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, BusinessReviewGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetBusinessReviewGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the BusinessReview model
   */
  readonly fields: BusinessReviewFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for BusinessReview.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__BusinessReviewClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    business<T extends BusinessDefaultArgs<ExtArgs> = {}>(args?: Subset<T, BusinessDefaultArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    user<T extends BusinessReview$userArgs<ExtArgs> = {}>(args?: Subset<T, BusinessReview$userArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the BusinessReview model
   */
  interface BusinessReviewFieldRefs {
    readonly id: FieldRef<"BusinessReview", 'Int'>
    readonly userId: FieldRef<"BusinessReview", 'Int'>
    readonly businessId: FieldRef<"BusinessReview", 'Int'>
    readonly reviewerName: FieldRef<"BusinessReview", 'String'>
    readonly reviewerImage: FieldRef<"BusinessReview", 'String'>
    readonly rating: FieldRef<"BusinessReview", 'Float'>
    readonly reviewText: FieldRef<"BusinessReview", 'String'>
    readonly reviewDate: FieldRef<"BusinessReview", 'String'>
    readonly profileLink: FieldRef<"BusinessReview", 'String'>
    readonly source: FieldRef<"BusinessReview", 'String'>
    readonly images: FieldRef<"BusinessReview", 'String[]'>
    readonly createdAt: FieldRef<"BusinessReview", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * BusinessReview findUnique
   */
  export type BusinessReviewFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter, which BusinessReview to fetch.
     */
    where: BusinessReviewWhereUniqueInput
  }

  /**
   * BusinessReview findUniqueOrThrow
   */
  export type BusinessReviewFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter, which BusinessReview to fetch.
     */
    where: BusinessReviewWhereUniqueInput
  }

  /**
   * BusinessReview findFirst
   */
  export type BusinessReviewFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter, which BusinessReview to fetch.
     */
    where?: BusinessReviewWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of BusinessReviews to fetch.
     */
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for BusinessReviews.
     */
    cursor?: BusinessReviewWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` BusinessReviews from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` BusinessReviews.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of BusinessReviews.
     */
    distinct?: BusinessReviewScalarFieldEnum | BusinessReviewScalarFieldEnum[]
  }

  /**
   * BusinessReview findFirstOrThrow
   */
  export type BusinessReviewFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter, which BusinessReview to fetch.
     */
    where?: BusinessReviewWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of BusinessReviews to fetch.
     */
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for BusinessReviews.
     */
    cursor?: BusinessReviewWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` BusinessReviews from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` BusinessReviews.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of BusinessReviews.
     */
    distinct?: BusinessReviewScalarFieldEnum | BusinessReviewScalarFieldEnum[]
  }

  /**
   * BusinessReview findMany
   */
  export type BusinessReviewFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter, which BusinessReviews to fetch.
     */
    where?: BusinessReviewWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of BusinessReviews to fetch.
     */
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing BusinessReviews.
     */
    cursor?: BusinessReviewWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` BusinessReviews from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` BusinessReviews.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of BusinessReviews.
     */
    distinct?: BusinessReviewScalarFieldEnum | BusinessReviewScalarFieldEnum[]
  }

  /**
   * BusinessReview create
   */
  export type BusinessReviewCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * The data needed to create a BusinessReview.
     */
    data: XOR<BusinessReviewCreateInput, BusinessReviewUncheckedCreateInput>
  }

  /**
   * BusinessReview createMany
   */
  export type BusinessReviewCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many BusinessReviews.
     */
    data: BusinessReviewCreateManyInput | BusinessReviewCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * BusinessReview createManyAndReturn
   */
  export type BusinessReviewCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * The data used to create many BusinessReviews.
     */
    data: BusinessReviewCreateManyInput | BusinessReviewCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * BusinessReview update
   */
  export type BusinessReviewUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * The data needed to update a BusinessReview.
     */
    data: XOR<BusinessReviewUpdateInput, BusinessReviewUncheckedUpdateInput>
    /**
     * Choose, which BusinessReview to update.
     */
    where: BusinessReviewWhereUniqueInput
  }

  /**
   * BusinessReview updateMany
   */
  export type BusinessReviewUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update BusinessReviews.
     */
    data: XOR<BusinessReviewUpdateManyMutationInput, BusinessReviewUncheckedUpdateManyInput>
    /**
     * Filter which BusinessReviews to update
     */
    where?: BusinessReviewWhereInput
    /**
     * Limit how many BusinessReviews to update.
     */
    limit?: number
  }

  /**
   * BusinessReview updateManyAndReturn
   */
  export type BusinessReviewUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * The data used to update BusinessReviews.
     */
    data: XOR<BusinessReviewUpdateManyMutationInput, BusinessReviewUncheckedUpdateManyInput>
    /**
     * Filter which BusinessReviews to update
     */
    where?: BusinessReviewWhereInput
    /**
     * Limit how many BusinessReviews to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * BusinessReview upsert
   */
  export type BusinessReviewUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * The filter to search for the BusinessReview to update in case it exists.
     */
    where: BusinessReviewWhereUniqueInput
    /**
     * In case the BusinessReview found by the `where` argument doesn't exist, create a new BusinessReview with this data.
     */
    create: XOR<BusinessReviewCreateInput, BusinessReviewUncheckedCreateInput>
    /**
     * In case the BusinessReview was found with the provided `where` argument, update it with this data.
     */
    update: XOR<BusinessReviewUpdateInput, BusinessReviewUncheckedUpdateInput>
  }

  /**
   * BusinessReview delete
   */
  export type BusinessReviewDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    /**
     * Filter which BusinessReview to delete.
     */
    where: BusinessReviewWhereUniqueInput
  }

  /**
   * BusinessReview deleteMany
   */
  export type BusinessReviewDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which BusinessReviews to delete
     */
    where?: BusinessReviewWhereInput
    /**
     * Limit how many BusinessReviews to delete.
     */
    limit?: number
  }

  /**
   * BusinessReview.user
   */
  export type BusinessReview$userArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    where?: UserWhereInput
  }

  /**
   * BusinessReview without action
   */
  export type BusinessReviewDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
  }


  /**
   * Model ScrapeJob
   */

  export type AggregateScrapeJob = {
    _count: ScrapeJobCountAggregateOutputType | null
    _avg: ScrapeJobAvgAggregateOutputType | null
    _sum: ScrapeJobSumAggregateOutputType | null
    _min: ScrapeJobMinAggregateOutputType | null
    _max: ScrapeJobMaxAggregateOutputType | null
  }

  export type ScrapeJobAvgAggregateOutputType = {
    userId: number | null
    total: number | null
    saved: number | null
    duplicates: number | null
  }

  export type ScrapeJobSumAggregateOutputType = {
    userId: number | null
    total: number | null
    saved: number | null
    duplicates: number | null
  }

  export type ScrapeJobMinAggregateOutputType = {
    id: string | null
    userId: number | null
    total: number | null
    saved: number | null
    duplicates: number | null
    current: string | null
    status: string | null
    error: string | null
    updatedAt: Date | null
    createdAt: Date | null
  }

  export type ScrapeJobMaxAggregateOutputType = {
    id: string | null
    userId: number | null
    total: number | null
    saved: number | null
    duplicates: number | null
    current: string | null
    status: string | null
    error: string | null
    updatedAt: Date | null
    createdAt: Date | null
  }

  export type ScrapeJobCountAggregateOutputType = {
    id: number
    userId: number
    total: number
    saved: number
    duplicates: number
    current: number
    status: number
    error: number
    updatedAt: number
    createdAt: number
    _all: number
  }


  export type ScrapeJobAvgAggregateInputType = {
    userId?: true
    total?: true
    saved?: true
    duplicates?: true
  }

  export type ScrapeJobSumAggregateInputType = {
    userId?: true
    total?: true
    saved?: true
    duplicates?: true
  }

  export type ScrapeJobMinAggregateInputType = {
    id?: true
    userId?: true
    total?: true
    saved?: true
    duplicates?: true
    current?: true
    status?: true
    error?: true
    updatedAt?: true
    createdAt?: true
  }

  export type ScrapeJobMaxAggregateInputType = {
    id?: true
    userId?: true
    total?: true
    saved?: true
    duplicates?: true
    current?: true
    status?: true
    error?: true
    updatedAt?: true
    createdAt?: true
  }

  export type ScrapeJobCountAggregateInputType = {
    id?: true
    userId?: true
    total?: true
    saved?: true
    duplicates?: true
    current?: true
    status?: true
    error?: true
    updatedAt?: true
    createdAt?: true
    _all?: true
  }

  export type ScrapeJobAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ScrapeJob to aggregate.
     */
    where?: ScrapeJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ScrapeJobs to fetch.
     */
    orderBy?: ScrapeJobOrderByWithRelationInput | ScrapeJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: ScrapeJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ScrapeJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ScrapeJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned ScrapeJobs
    **/
    _count?: true | ScrapeJobCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: ScrapeJobAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: ScrapeJobSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: ScrapeJobMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: ScrapeJobMaxAggregateInputType
  }

  export type GetScrapeJobAggregateType<T extends ScrapeJobAggregateArgs> = {
        [P in keyof T & keyof AggregateScrapeJob]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateScrapeJob[P]>
      : GetScalarType<T[P], AggregateScrapeJob[P]>
  }




  export type ScrapeJobGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: ScrapeJobWhereInput
    orderBy?: ScrapeJobOrderByWithAggregationInput | ScrapeJobOrderByWithAggregationInput[]
    by: ScrapeJobScalarFieldEnum[] | ScrapeJobScalarFieldEnum
    having?: ScrapeJobScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: ScrapeJobCountAggregateInputType | true
    _avg?: ScrapeJobAvgAggregateInputType
    _sum?: ScrapeJobSumAggregateInputType
    _min?: ScrapeJobMinAggregateInputType
    _max?: ScrapeJobMaxAggregateInputType
  }

  export type ScrapeJobGroupByOutputType = {
    id: string
    userId: number
    total: number
    saved: number
    duplicates: number
    current: string | null
    status: string
    error: string | null
    updatedAt: Date
    createdAt: Date
    _count: ScrapeJobCountAggregateOutputType | null
    _avg: ScrapeJobAvgAggregateOutputType | null
    _sum: ScrapeJobSumAggregateOutputType | null
    _min: ScrapeJobMinAggregateOutputType | null
    _max: ScrapeJobMaxAggregateOutputType | null
  }

  type GetScrapeJobGroupByPayload<T extends ScrapeJobGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<ScrapeJobGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof ScrapeJobGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], ScrapeJobGroupByOutputType[P]>
            : GetScalarType<T[P], ScrapeJobGroupByOutputType[P]>
        }
      >
    >


  export type ScrapeJobSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    total?: boolean
    saved?: boolean
    duplicates?: boolean
    current?: boolean
    status?: boolean
    error?: boolean
    updatedAt?: boolean
    createdAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["scrapeJob"]>

  export type ScrapeJobSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    total?: boolean
    saved?: boolean
    duplicates?: boolean
    current?: boolean
    status?: boolean
    error?: boolean
    updatedAt?: boolean
    createdAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["scrapeJob"]>

  export type ScrapeJobSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    total?: boolean
    saved?: boolean
    duplicates?: boolean
    current?: boolean
    status?: boolean
    error?: boolean
    updatedAt?: boolean
    createdAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["scrapeJob"]>

  export type ScrapeJobSelectScalar = {
    id?: boolean
    userId?: boolean
    total?: boolean
    saved?: boolean
    duplicates?: boolean
    current?: boolean
    status?: boolean
    error?: boolean
    updatedAt?: boolean
    createdAt?: boolean
  }

  export type ScrapeJobOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "total" | "saved" | "duplicates" | "current" | "status" | "error" | "updatedAt" | "createdAt", ExtArgs["result"]["scrapeJob"]>
  export type ScrapeJobInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type ScrapeJobIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type ScrapeJobIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $ScrapeJobPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "ScrapeJob"
    objects: {
      user: Prisma.$UserPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: string
      userId: number
      total: number
      saved: number
      duplicates: number
      current: string | null
      status: string
      error: string | null
      updatedAt: Date
      createdAt: Date
    }, ExtArgs["result"]["scrapeJob"]>
    composites: {}
  }

  type ScrapeJobGetPayload<S extends boolean | null | undefined | ScrapeJobDefaultArgs> = $Result.GetResult<Prisma.$ScrapeJobPayload, S>

  type ScrapeJobCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<ScrapeJobFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: ScrapeJobCountAggregateInputType | true
    }

  export interface ScrapeJobDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['ScrapeJob'], meta: { name: 'ScrapeJob' } }
    /**
     * Find zero or one ScrapeJob that matches the filter.
     * @param {ScrapeJobFindUniqueArgs} args - Arguments to find a ScrapeJob
     * @example
     * // Get one ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends ScrapeJobFindUniqueArgs>(args: SelectSubset<T, ScrapeJobFindUniqueArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one ScrapeJob that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {ScrapeJobFindUniqueOrThrowArgs} args - Arguments to find a ScrapeJob
     * @example
     * // Get one ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends ScrapeJobFindUniqueOrThrowArgs>(args: SelectSubset<T, ScrapeJobFindUniqueOrThrowArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ScrapeJob that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobFindFirstArgs} args - Arguments to find a ScrapeJob
     * @example
     * // Get one ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends ScrapeJobFindFirstArgs>(args?: SelectSubset<T, ScrapeJobFindFirstArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first ScrapeJob that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobFindFirstOrThrowArgs} args - Arguments to find a ScrapeJob
     * @example
     * // Get one ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends ScrapeJobFindFirstOrThrowArgs>(args?: SelectSubset<T, ScrapeJobFindFirstOrThrowArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more ScrapeJobs that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all ScrapeJobs
     * const scrapeJobs = await prisma.scrapeJob.findMany()
     * 
     * // Get first 10 ScrapeJobs
     * const scrapeJobs = await prisma.scrapeJob.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const scrapeJobWithIdOnly = await prisma.scrapeJob.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends ScrapeJobFindManyArgs>(args?: SelectSubset<T, ScrapeJobFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a ScrapeJob.
     * @param {ScrapeJobCreateArgs} args - Arguments to create a ScrapeJob.
     * @example
     * // Create one ScrapeJob
     * const ScrapeJob = await prisma.scrapeJob.create({
     *   data: {
     *     // ... data to create a ScrapeJob
     *   }
     * })
     * 
     */
    create<T extends ScrapeJobCreateArgs>(args: SelectSubset<T, ScrapeJobCreateArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many ScrapeJobs.
     * @param {ScrapeJobCreateManyArgs} args - Arguments to create many ScrapeJobs.
     * @example
     * // Create many ScrapeJobs
     * const scrapeJob = await prisma.scrapeJob.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends ScrapeJobCreateManyArgs>(args?: SelectSubset<T, ScrapeJobCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many ScrapeJobs and returns the data saved in the database.
     * @param {ScrapeJobCreateManyAndReturnArgs} args - Arguments to create many ScrapeJobs.
     * @example
     * // Create many ScrapeJobs
     * const scrapeJob = await prisma.scrapeJob.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many ScrapeJobs and only return the `id`
     * const scrapeJobWithIdOnly = await prisma.scrapeJob.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends ScrapeJobCreateManyAndReturnArgs>(args?: SelectSubset<T, ScrapeJobCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a ScrapeJob.
     * @param {ScrapeJobDeleteArgs} args - Arguments to delete one ScrapeJob.
     * @example
     * // Delete one ScrapeJob
     * const ScrapeJob = await prisma.scrapeJob.delete({
     *   where: {
     *     // ... filter to delete one ScrapeJob
     *   }
     * })
     * 
     */
    delete<T extends ScrapeJobDeleteArgs>(args: SelectSubset<T, ScrapeJobDeleteArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one ScrapeJob.
     * @param {ScrapeJobUpdateArgs} args - Arguments to update one ScrapeJob.
     * @example
     * // Update one ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends ScrapeJobUpdateArgs>(args: SelectSubset<T, ScrapeJobUpdateArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more ScrapeJobs.
     * @param {ScrapeJobDeleteManyArgs} args - Arguments to filter ScrapeJobs to delete.
     * @example
     * // Delete a few ScrapeJobs
     * const { count } = await prisma.scrapeJob.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends ScrapeJobDeleteManyArgs>(args?: SelectSubset<T, ScrapeJobDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ScrapeJobs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many ScrapeJobs
     * const scrapeJob = await prisma.scrapeJob.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends ScrapeJobUpdateManyArgs>(args: SelectSubset<T, ScrapeJobUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more ScrapeJobs and returns the data updated in the database.
     * @param {ScrapeJobUpdateManyAndReturnArgs} args - Arguments to update many ScrapeJobs.
     * @example
     * // Update many ScrapeJobs
     * const scrapeJob = await prisma.scrapeJob.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more ScrapeJobs and only return the `id`
     * const scrapeJobWithIdOnly = await prisma.scrapeJob.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends ScrapeJobUpdateManyAndReturnArgs>(args: SelectSubset<T, ScrapeJobUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one ScrapeJob.
     * @param {ScrapeJobUpsertArgs} args - Arguments to update or create a ScrapeJob.
     * @example
     * // Update or create a ScrapeJob
     * const scrapeJob = await prisma.scrapeJob.upsert({
     *   create: {
     *     // ... data to create a ScrapeJob
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the ScrapeJob we want to update
     *   }
     * })
     */
    upsert<T extends ScrapeJobUpsertArgs>(args: SelectSubset<T, ScrapeJobUpsertArgs<ExtArgs>>): Prisma__ScrapeJobClient<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of ScrapeJobs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobCountArgs} args - Arguments to filter ScrapeJobs to count.
     * @example
     * // Count the number of ScrapeJobs
     * const count = await prisma.scrapeJob.count({
     *   where: {
     *     // ... the filter for the ScrapeJobs we want to count
     *   }
     * })
    **/
    count<T extends ScrapeJobCountArgs>(
      args?: Subset<T, ScrapeJobCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], ScrapeJobCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a ScrapeJob.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends ScrapeJobAggregateArgs>(args: Subset<T, ScrapeJobAggregateArgs>): Prisma.PrismaPromise<GetScrapeJobAggregateType<T>>

    /**
     * Group by ScrapeJob.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {ScrapeJobGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends ScrapeJobGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: ScrapeJobGroupByArgs['orderBy'] }
        : { orderBy?: ScrapeJobGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, ScrapeJobGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetScrapeJobGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the ScrapeJob model
   */
  readonly fields: ScrapeJobFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for ScrapeJob.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__ScrapeJobClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the ScrapeJob model
   */
  interface ScrapeJobFieldRefs {
    readonly id: FieldRef<"ScrapeJob", 'String'>
    readonly userId: FieldRef<"ScrapeJob", 'Int'>
    readonly total: FieldRef<"ScrapeJob", 'Int'>
    readonly saved: FieldRef<"ScrapeJob", 'Int'>
    readonly duplicates: FieldRef<"ScrapeJob", 'Int'>
    readonly current: FieldRef<"ScrapeJob", 'String'>
    readonly status: FieldRef<"ScrapeJob", 'String'>
    readonly error: FieldRef<"ScrapeJob", 'String'>
    readonly updatedAt: FieldRef<"ScrapeJob", 'DateTime'>
    readonly createdAt: FieldRef<"ScrapeJob", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * ScrapeJob findUnique
   */
  export type ScrapeJobFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter, which ScrapeJob to fetch.
     */
    where: ScrapeJobWhereUniqueInput
  }

  /**
   * ScrapeJob findUniqueOrThrow
   */
  export type ScrapeJobFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter, which ScrapeJob to fetch.
     */
    where: ScrapeJobWhereUniqueInput
  }

  /**
   * ScrapeJob findFirst
   */
  export type ScrapeJobFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter, which ScrapeJob to fetch.
     */
    where?: ScrapeJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ScrapeJobs to fetch.
     */
    orderBy?: ScrapeJobOrderByWithRelationInput | ScrapeJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ScrapeJobs.
     */
    cursor?: ScrapeJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ScrapeJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ScrapeJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ScrapeJobs.
     */
    distinct?: ScrapeJobScalarFieldEnum | ScrapeJobScalarFieldEnum[]
  }

  /**
   * ScrapeJob findFirstOrThrow
   */
  export type ScrapeJobFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter, which ScrapeJob to fetch.
     */
    where?: ScrapeJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ScrapeJobs to fetch.
     */
    orderBy?: ScrapeJobOrderByWithRelationInput | ScrapeJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for ScrapeJobs.
     */
    cursor?: ScrapeJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ScrapeJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ScrapeJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ScrapeJobs.
     */
    distinct?: ScrapeJobScalarFieldEnum | ScrapeJobScalarFieldEnum[]
  }

  /**
   * ScrapeJob findMany
   */
  export type ScrapeJobFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter, which ScrapeJobs to fetch.
     */
    where?: ScrapeJobWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of ScrapeJobs to fetch.
     */
    orderBy?: ScrapeJobOrderByWithRelationInput | ScrapeJobOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing ScrapeJobs.
     */
    cursor?: ScrapeJobWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` ScrapeJobs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` ScrapeJobs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of ScrapeJobs.
     */
    distinct?: ScrapeJobScalarFieldEnum | ScrapeJobScalarFieldEnum[]
  }

  /**
   * ScrapeJob create
   */
  export type ScrapeJobCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * The data needed to create a ScrapeJob.
     */
    data: XOR<ScrapeJobCreateInput, ScrapeJobUncheckedCreateInput>
  }

  /**
   * ScrapeJob createMany
   */
  export type ScrapeJobCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many ScrapeJobs.
     */
    data: ScrapeJobCreateManyInput | ScrapeJobCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * ScrapeJob createManyAndReturn
   */
  export type ScrapeJobCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * The data used to create many ScrapeJobs.
     */
    data: ScrapeJobCreateManyInput | ScrapeJobCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * ScrapeJob update
   */
  export type ScrapeJobUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * The data needed to update a ScrapeJob.
     */
    data: XOR<ScrapeJobUpdateInput, ScrapeJobUncheckedUpdateInput>
    /**
     * Choose, which ScrapeJob to update.
     */
    where: ScrapeJobWhereUniqueInput
  }

  /**
   * ScrapeJob updateMany
   */
  export type ScrapeJobUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update ScrapeJobs.
     */
    data: XOR<ScrapeJobUpdateManyMutationInput, ScrapeJobUncheckedUpdateManyInput>
    /**
     * Filter which ScrapeJobs to update
     */
    where?: ScrapeJobWhereInput
    /**
     * Limit how many ScrapeJobs to update.
     */
    limit?: number
  }

  /**
   * ScrapeJob updateManyAndReturn
   */
  export type ScrapeJobUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * The data used to update ScrapeJobs.
     */
    data: XOR<ScrapeJobUpdateManyMutationInput, ScrapeJobUncheckedUpdateManyInput>
    /**
     * Filter which ScrapeJobs to update
     */
    where?: ScrapeJobWhereInput
    /**
     * Limit how many ScrapeJobs to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * ScrapeJob upsert
   */
  export type ScrapeJobUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * The filter to search for the ScrapeJob to update in case it exists.
     */
    where: ScrapeJobWhereUniqueInput
    /**
     * In case the ScrapeJob found by the `where` argument doesn't exist, create a new ScrapeJob with this data.
     */
    create: XOR<ScrapeJobCreateInput, ScrapeJobUncheckedCreateInput>
    /**
     * In case the ScrapeJob was found with the provided `where` argument, update it with this data.
     */
    update: XOR<ScrapeJobUpdateInput, ScrapeJobUncheckedUpdateInput>
  }

  /**
   * ScrapeJob delete
   */
  export type ScrapeJobDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    /**
     * Filter which ScrapeJob to delete.
     */
    where: ScrapeJobWhereUniqueInput
  }

  /**
   * ScrapeJob deleteMany
   */
  export type ScrapeJobDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which ScrapeJobs to delete
     */
    where?: ScrapeJobWhereInput
    /**
     * Limit how many ScrapeJobs to delete.
     */
    limit?: number
  }

  /**
   * ScrapeJob without action
   */
  export type ScrapeJobDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
  }


  /**
   * Model User
   */

  export type AggregateUser = {
    _count: UserCountAggregateOutputType | null
    _avg: UserAvgAggregateOutputType | null
    _sum: UserSumAggregateOutputType | null
    _min: UserMinAggregateOutputType | null
    _max: UserMaxAggregateOutputType | null
  }

  export type UserAvgAggregateOutputType = {
    id: number | null
  }

  export type UserSumAggregateOutputType = {
    id: number | null
  }

  export type UserMinAggregateOutputType = {
    id: number | null
    email: string | null
    password: string | null
    role: $Enums.UserRole | null
    createdAt: Date | null
  }

  export type UserMaxAggregateOutputType = {
    id: number | null
    email: string | null
    password: string | null
    role: $Enums.UserRole | null
    createdAt: Date | null
  }

  export type UserCountAggregateOutputType = {
    id: number
    email: number
    password: number
    role: number
    createdAt: number
    _all: number
  }


  export type UserAvgAggregateInputType = {
    id?: true
  }

  export type UserSumAggregateInputType = {
    id?: true
  }

  export type UserMinAggregateInputType = {
    id?: true
    email?: true
    password?: true
    role?: true
    createdAt?: true
  }

  export type UserMaxAggregateInputType = {
    id?: true
    email?: true
    password?: true
    role?: true
    createdAt?: true
  }

  export type UserCountAggregateInputType = {
    id?: true
    email?: true
    password?: true
    role?: true
    createdAt?: true
    _all?: true
  }

  export type UserAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which User to aggregate.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Users
    **/
    _count?: true | UserCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: UserAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: UserSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: UserMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: UserMaxAggregateInputType
  }

  export type GetUserAggregateType<T extends UserAggregateArgs> = {
        [P in keyof T & keyof AggregateUser]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateUser[P]>
      : GetScalarType<T[P], AggregateUser[P]>
  }




  export type UserGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: UserWhereInput
    orderBy?: UserOrderByWithAggregationInput | UserOrderByWithAggregationInput[]
    by: UserScalarFieldEnum[] | UserScalarFieldEnum
    having?: UserScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: UserCountAggregateInputType | true
    _avg?: UserAvgAggregateInputType
    _sum?: UserSumAggregateInputType
    _min?: UserMinAggregateInputType
    _max?: UserMaxAggregateInputType
  }

  export type UserGroupByOutputType = {
    id: number
    email: string
    password: string
    role: $Enums.UserRole
    createdAt: Date
    _count: UserCountAggregateOutputType | null
    _avg: UserAvgAggregateOutputType | null
    _sum: UserSumAggregateOutputType | null
    _min: UserMinAggregateOutputType | null
    _max: UserMaxAggregateOutputType | null
  }

  type GetUserGroupByPayload<T extends UserGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<UserGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof UserGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], UserGroupByOutputType[P]>
            : GetScalarType<T[P], UserGroupByOutputType[P]>
        }
      >
    >


  export type UserSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    password?: boolean
    role?: boolean
    createdAt?: boolean
    businesses?: boolean | User$businessesArgs<ExtArgs>
    jobs?: boolean | User$jobsArgs<ExtArgs>
    reviews?: boolean | User$reviewsArgs<ExtArgs>
    timelines?: boolean | User$timelinesArgs<ExtArgs>
    autoLogs?: boolean | User$autoLogsArgs<ExtArgs>
    autosenderConfig?: boolean | User$autosenderConfigArgs<ExtArgs>
    _count?: boolean | UserCountOutputTypeDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["user"]>

  export type UserSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    password?: boolean
    role?: boolean
    createdAt?: boolean
  }, ExtArgs["result"]["user"]>

  export type UserSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    email?: boolean
    password?: boolean
    role?: boolean
    createdAt?: boolean
  }, ExtArgs["result"]["user"]>

  export type UserSelectScalar = {
    id?: boolean
    email?: boolean
    password?: boolean
    role?: boolean
    createdAt?: boolean
  }

  export type UserOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "email" | "password" | "role" | "createdAt", ExtArgs["result"]["user"]>
  export type UserInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    businesses?: boolean | User$businessesArgs<ExtArgs>
    jobs?: boolean | User$jobsArgs<ExtArgs>
    reviews?: boolean | User$reviewsArgs<ExtArgs>
    timelines?: boolean | User$timelinesArgs<ExtArgs>
    autoLogs?: boolean | User$autoLogsArgs<ExtArgs>
    autosenderConfig?: boolean | User$autosenderConfigArgs<ExtArgs>
    _count?: boolean | UserCountOutputTypeDefaultArgs<ExtArgs>
  }
  export type UserIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}
  export type UserIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {}

  export type $UserPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "User"
    objects: {
      businesses: Prisma.$BusinessPayload<ExtArgs>[]
      jobs: Prisma.$ScrapeJobPayload<ExtArgs>[]
      reviews: Prisma.$BusinessReviewPayload<ExtArgs>[]
      timelines: Prisma.$TimelinePayload<ExtArgs>[]
      autoLogs: Prisma.$AutosenderLogPayload<ExtArgs>[]
      autosenderConfig: Prisma.$AutosenderConfigPayload<ExtArgs> | null
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      email: string
      password: string
      role: $Enums.UserRole
      createdAt: Date
    }, ExtArgs["result"]["user"]>
    composites: {}
  }

  type UserGetPayload<S extends boolean | null | undefined | UserDefaultArgs> = $Result.GetResult<Prisma.$UserPayload, S>

  type UserCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<UserFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: UserCountAggregateInputType | true
    }

  export interface UserDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['User'], meta: { name: 'User' } }
    /**
     * Find zero or one User that matches the filter.
     * @param {UserFindUniqueArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends UserFindUniqueArgs>(args: SelectSubset<T, UserFindUniqueArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one User that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {UserFindUniqueOrThrowArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends UserFindUniqueOrThrowArgs>(args: SelectSubset<T, UserFindUniqueOrThrowArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first User that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindFirstArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends UserFindFirstArgs>(args?: SelectSubset<T, UserFindFirstArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first User that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindFirstOrThrowArgs} args - Arguments to find a User
     * @example
     * // Get one User
     * const user = await prisma.user.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends UserFindFirstOrThrowArgs>(args?: SelectSubset<T, UserFindFirstOrThrowArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Users that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Users
     * const users = await prisma.user.findMany()
     * 
     * // Get first 10 Users
     * const users = await prisma.user.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const userWithIdOnly = await prisma.user.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends UserFindManyArgs>(args?: SelectSubset<T, UserFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a User.
     * @param {UserCreateArgs} args - Arguments to create a User.
     * @example
     * // Create one User
     * const User = await prisma.user.create({
     *   data: {
     *     // ... data to create a User
     *   }
     * })
     * 
     */
    create<T extends UserCreateArgs>(args: SelectSubset<T, UserCreateArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Users.
     * @param {UserCreateManyArgs} args - Arguments to create many Users.
     * @example
     * // Create many Users
     * const user = await prisma.user.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends UserCreateManyArgs>(args?: SelectSubset<T, UserCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Users and returns the data saved in the database.
     * @param {UserCreateManyAndReturnArgs} args - Arguments to create many Users.
     * @example
     * // Create many Users
     * const user = await prisma.user.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Users and only return the `id`
     * const userWithIdOnly = await prisma.user.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends UserCreateManyAndReturnArgs>(args?: SelectSubset<T, UserCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a User.
     * @param {UserDeleteArgs} args - Arguments to delete one User.
     * @example
     * // Delete one User
     * const User = await prisma.user.delete({
     *   where: {
     *     // ... filter to delete one User
     *   }
     * })
     * 
     */
    delete<T extends UserDeleteArgs>(args: SelectSubset<T, UserDeleteArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one User.
     * @param {UserUpdateArgs} args - Arguments to update one User.
     * @example
     * // Update one User
     * const user = await prisma.user.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends UserUpdateArgs>(args: SelectSubset<T, UserUpdateArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Users.
     * @param {UserDeleteManyArgs} args - Arguments to filter Users to delete.
     * @example
     * // Delete a few Users
     * const { count } = await prisma.user.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends UserDeleteManyArgs>(args?: SelectSubset<T, UserDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Users.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Users
     * const user = await prisma.user.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends UserUpdateManyArgs>(args: SelectSubset<T, UserUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Users and returns the data updated in the database.
     * @param {UserUpdateManyAndReturnArgs} args - Arguments to update many Users.
     * @example
     * // Update many Users
     * const user = await prisma.user.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Users and only return the `id`
     * const userWithIdOnly = await prisma.user.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends UserUpdateManyAndReturnArgs>(args: SelectSubset<T, UserUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one User.
     * @param {UserUpsertArgs} args - Arguments to update or create a User.
     * @example
     * // Update or create a User
     * const user = await prisma.user.upsert({
     *   create: {
     *     // ... data to create a User
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the User we want to update
     *   }
     * })
     */
    upsert<T extends UserUpsertArgs>(args: SelectSubset<T, UserUpsertArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Users.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserCountArgs} args - Arguments to filter Users to count.
     * @example
     * // Count the number of Users
     * const count = await prisma.user.count({
     *   where: {
     *     // ... the filter for the Users we want to count
     *   }
     * })
    **/
    count<T extends UserCountArgs>(
      args?: Subset<T, UserCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], UserCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a User.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends UserAggregateArgs>(args: Subset<T, UserAggregateArgs>): Prisma.PrismaPromise<GetUserAggregateType<T>>

    /**
     * Group by User.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {UserGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends UserGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: UserGroupByArgs['orderBy'] }
        : { orderBy?: UserGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, UserGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetUserGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the User model
   */
  readonly fields: UserFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for User.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__UserClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    businesses<T extends User$businessesArgs<ExtArgs> = {}>(args?: Subset<T, User$businessesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    jobs<T extends User$jobsArgs<ExtArgs> = {}>(args?: Subset<T, User$jobsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$ScrapeJobPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    reviews<T extends User$reviewsArgs<ExtArgs> = {}>(args?: Subset<T, User$reviewsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$BusinessReviewPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    timelines<T extends User$timelinesArgs<ExtArgs> = {}>(args?: Subset<T, User$timelinesArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    autoLogs<T extends User$autoLogsArgs<ExtArgs> = {}>(args?: Subset<T, User$autoLogsArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findMany", GlobalOmitOptions> | Null>
    autosenderConfig<T extends User$autosenderConfigArgs<ExtArgs> = {}>(args?: Subset<T, User$autosenderConfigArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the User model
   */
  interface UserFieldRefs {
    readonly id: FieldRef<"User", 'Int'>
    readonly email: FieldRef<"User", 'String'>
    readonly password: FieldRef<"User", 'String'>
    readonly role: FieldRef<"User", 'UserRole'>
    readonly createdAt: FieldRef<"User", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * User findUnique
   */
  export type UserFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User findUniqueOrThrow
   */
  export type UserFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User findFirst
   */
  export type UserFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Users.
     */
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User findFirstOrThrow
   */
  export type UserFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which User to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Users.
     */
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User findMany
   */
  export type UserFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter, which Users to fetch.
     */
    where?: UserWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Users to fetch.
     */
    orderBy?: UserOrderByWithRelationInput | UserOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Users.
     */
    cursor?: UserWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Users from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Users.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Users.
     */
    distinct?: UserScalarFieldEnum | UserScalarFieldEnum[]
  }

  /**
   * User create
   */
  export type UserCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The data needed to create a User.
     */
    data: XOR<UserCreateInput, UserUncheckedCreateInput>
  }

  /**
   * User createMany
   */
  export type UserCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Users.
     */
    data: UserCreateManyInput | UserCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * User createManyAndReturn
   */
  export type UserCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * The data used to create many Users.
     */
    data: UserCreateManyInput | UserCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * User update
   */
  export type UserUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The data needed to update a User.
     */
    data: XOR<UserUpdateInput, UserUncheckedUpdateInput>
    /**
     * Choose, which User to update.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User updateMany
   */
  export type UserUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Users.
     */
    data: XOR<UserUpdateManyMutationInput, UserUncheckedUpdateManyInput>
    /**
     * Filter which Users to update
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to update.
     */
    limit?: number
  }

  /**
   * User updateManyAndReturn
   */
  export type UserUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * The data used to update Users.
     */
    data: XOR<UserUpdateManyMutationInput, UserUncheckedUpdateManyInput>
    /**
     * Filter which Users to update
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to update.
     */
    limit?: number
  }

  /**
   * User upsert
   */
  export type UserUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * The filter to search for the User to update in case it exists.
     */
    where: UserWhereUniqueInput
    /**
     * In case the User found by the `where` argument doesn't exist, create a new User with this data.
     */
    create: XOR<UserCreateInput, UserUncheckedCreateInput>
    /**
     * In case the User was found with the provided `where` argument, update it with this data.
     */
    update: XOR<UserUpdateInput, UserUncheckedUpdateInput>
  }

  /**
   * User delete
   */
  export type UserDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
    /**
     * Filter which User to delete.
     */
    where: UserWhereUniqueInput
  }

  /**
   * User deleteMany
   */
  export type UserDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Users to delete
     */
    where?: UserWhereInput
    /**
     * Limit how many Users to delete.
     */
    limit?: number
  }

  /**
   * User.businesses
   */
  export type User$businessesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Business
     */
    select?: BusinessSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Business
     */
    omit?: BusinessOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessInclude<ExtArgs> | null
    where?: BusinessWhereInput
    orderBy?: BusinessOrderByWithRelationInput | BusinessOrderByWithRelationInput[]
    cursor?: BusinessWhereUniqueInput
    take?: number
    skip?: number
    distinct?: BusinessScalarFieldEnum | BusinessScalarFieldEnum[]
  }

  /**
   * User.jobs
   */
  export type User$jobsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the ScrapeJob
     */
    select?: ScrapeJobSelect<ExtArgs> | null
    /**
     * Omit specific fields from the ScrapeJob
     */
    omit?: ScrapeJobOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: ScrapeJobInclude<ExtArgs> | null
    where?: ScrapeJobWhereInput
    orderBy?: ScrapeJobOrderByWithRelationInput | ScrapeJobOrderByWithRelationInput[]
    cursor?: ScrapeJobWhereUniqueInput
    take?: number
    skip?: number
    distinct?: ScrapeJobScalarFieldEnum | ScrapeJobScalarFieldEnum[]
  }

  /**
   * User.reviews
   */
  export type User$reviewsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the BusinessReview
     */
    select?: BusinessReviewSelect<ExtArgs> | null
    /**
     * Omit specific fields from the BusinessReview
     */
    omit?: BusinessReviewOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: BusinessReviewInclude<ExtArgs> | null
    where?: BusinessReviewWhereInput
    orderBy?: BusinessReviewOrderByWithRelationInput | BusinessReviewOrderByWithRelationInput[]
    cursor?: BusinessReviewWhereUniqueInput
    take?: number
    skip?: number
    distinct?: BusinessReviewScalarFieldEnum | BusinessReviewScalarFieldEnum[]
  }

  /**
   * User.timelines
   */
  export type User$timelinesArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    where?: TimelineWhereInput
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    cursor?: TimelineWhereUniqueInput
    take?: number
    skip?: number
    distinct?: TimelineScalarFieldEnum | TimelineScalarFieldEnum[]
  }

  /**
   * User.autoLogs
   */
  export type User$autoLogsArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    where?: AutosenderLogWhereInput
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    cursor?: AutosenderLogWhereUniqueInput
    take?: number
    skip?: number
    distinct?: AutosenderLogScalarFieldEnum | AutosenderLogScalarFieldEnum[]
  }

  /**
   * User.autosenderConfig
   */
  export type User$autosenderConfigArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    where?: AutosenderConfigWhereInput
  }

  /**
   * User without action
   */
  export type UserDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the User
     */
    select?: UserSelect<ExtArgs> | null
    /**
     * Omit specific fields from the User
     */
    omit?: UserOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: UserInclude<ExtArgs> | null
  }


  /**
   * Model Timeline
   */

  export type AggregateTimeline = {
    _count: TimelineCountAggregateOutputType | null
    _avg: TimelineAvgAggregateOutputType | null
    _sum: TimelineSumAggregateOutputType | null
    _min: TimelineMinAggregateOutputType | null
    _max: TimelineMaxAggregateOutputType | null
  }

  export type TimelineAvgAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
  }

  export type TimelineSumAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
  }

  export type TimelineMinAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
    type: $Enums.TimelineType | null
    content: string | null
    source: string | null
    nextFollowUp: Date | null
    createdAt: Date | null
  }

  export type TimelineMaxAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
    type: $Enums.TimelineType | null
    content: string | null
    source: string | null
    nextFollowUp: Date | null
    createdAt: Date | null
  }

  export type TimelineCountAggregateOutputType = {
    id: number
    businessId: number
    userId: number
    type: number
    content: number
    source: number
    nextFollowUp: number
    createdAt: number
    _all: number
  }


  export type TimelineAvgAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
  }

  export type TimelineSumAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
  }

  export type TimelineMinAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    type?: true
    content?: true
    source?: true
    nextFollowUp?: true
    createdAt?: true
  }

  export type TimelineMaxAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    type?: true
    content?: true
    source?: true
    nextFollowUp?: true
    createdAt?: true
  }

  export type TimelineCountAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    type?: true
    content?: true
    source?: true
    nextFollowUp?: true
    createdAt?: true
    _all?: true
  }

  export type TimelineAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Timeline to aggregate.
     */
    where?: TimelineWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Timelines to fetch.
     */
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: TimelineWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Timelines from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Timelines.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned Timelines
    **/
    _count?: true | TimelineCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: TimelineAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: TimelineSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: TimelineMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: TimelineMaxAggregateInputType
  }

  export type GetTimelineAggregateType<T extends TimelineAggregateArgs> = {
        [P in keyof T & keyof AggregateTimeline]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateTimeline[P]>
      : GetScalarType<T[P], AggregateTimeline[P]>
  }




  export type TimelineGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: TimelineWhereInput
    orderBy?: TimelineOrderByWithAggregationInput | TimelineOrderByWithAggregationInput[]
    by: TimelineScalarFieldEnum[] | TimelineScalarFieldEnum
    having?: TimelineScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: TimelineCountAggregateInputType | true
    _avg?: TimelineAvgAggregateInputType
    _sum?: TimelineSumAggregateInputType
    _min?: TimelineMinAggregateInputType
    _max?: TimelineMaxAggregateInputType
  }

  export type TimelineGroupByOutputType = {
    id: number
    businessId: number
    userId: number
    type: $Enums.TimelineType
    content: string | null
    source: string | null
    nextFollowUp: Date | null
    createdAt: Date
    _count: TimelineCountAggregateOutputType | null
    _avg: TimelineAvgAggregateOutputType | null
    _sum: TimelineSumAggregateOutputType | null
    _min: TimelineMinAggregateOutputType | null
    _max: TimelineMaxAggregateOutputType | null
  }

  type GetTimelineGroupByPayload<T extends TimelineGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<TimelineGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof TimelineGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], TimelineGroupByOutputType[P]>
            : GetScalarType<T[P], TimelineGroupByOutputType[P]>
        }
      >
    >


  export type TimelineSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    type?: boolean
    content?: boolean
    source?: boolean
    nextFollowUp?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["timeline"]>

  export type TimelineSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    type?: boolean
    content?: boolean
    source?: boolean
    nextFollowUp?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["timeline"]>

  export type TimelineSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    type?: boolean
    content?: boolean
    source?: boolean
    nextFollowUp?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["timeline"]>

  export type TimelineSelectScalar = {
    id?: boolean
    businessId?: boolean
    userId?: boolean
    type?: boolean
    content?: boolean
    source?: boolean
    nextFollowUp?: boolean
    createdAt?: boolean
  }

  export type TimelineOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "businessId" | "userId" | "type" | "content" | "source" | "nextFollowUp" | "createdAt", ExtArgs["result"]["timeline"]>
  export type TimelineInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type TimelineIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type TimelineIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $TimelinePayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "Timeline"
    objects: {
      business: Prisma.$BusinessPayload<ExtArgs>
      user: Prisma.$UserPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      businessId: number
      userId: number
      type: $Enums.TimelineType
      content: string | null
      source: string | null
      nextFollowUp: Date | null
      createdAt: Date
    }, ExtArgs["result"]["timeline"]>
    composites: {}
  }

  type TimelineGetPayload<S extends boolean | null | undefined | TimelineDefaultArgs> = $Result.GetResult<Prisma.$TimelinePayload, S>

  type TimelineCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<TimelineFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: TimelineCountAggregateInputType | true
    }

  export interface TimelineDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['Timeline'], meta: { name: 'Timeline' } }
    /**
     * Find zero or one Timeline that matches the filter.
     * @param {TimelineFindUniqueArgs} args - Arguments to find a Timeline
     * @example
     * // Get one Timeline
     * const timeline = await prisma.timeline.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends TimelineFindUniqueArgs>(args: SelectSubset<T, TimelineFindUniqueArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one Timeline that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {TimelineFindUniqueOrThrowArgs} args - Arguments to find a Timeline
     * @example
     * // Get one Timeline
     * const timeline = await prisma.timeline.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends TimelineFindUniqueOrThrowArgs>(args: SelectSubset<T, TimelineFindUniqueOrThrowArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Timeline that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineFindFirstArgs} args - Arguments to find a Timeline
     * @example
     * // Get one Timeline
     * const timeline = await prisma.timeline.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends TimelineFindFirstArgs>(args?: SelectSubset<T, TimelineFindFirstArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first Timeline that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineFindFirstOrThrowArgs} args - Arguments to find a Timeline
     * @example
     * // Get one Timeline
     * const timeline = await prisma.timeline.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends TimelineFindFirstOrThrowArgs>(args?: SelectSubset<T, TimelineFindFirstOrThrowArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more Timelines that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all Timelines
     * const timelines = await prisma.timeline.findMany()
     * 
     * // Get first 10 Timelines
     * const timelines = await prisma.timeline.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const timelineWithIdOnly = await prisma.timeline.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends TimelineFindManyArgs>(args?: SelectSubset<T, TimelineFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a Timeline.
     * @param {TimelineCreateArgs} args - Arguments to create a Timeline.
     * @example
     * // Create one Timeline
     * const Timeline = await prisma.timeline.create({
     *   data: {
     *     // ... data to create a Timeline
     *   }
     * })
     * 
     */
    create<T extends TimelineCreateArgs>(args: SelectSubset<T, TimelineCreateArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many Timelines.
     * @param {TimelineCreateManyArgs} args - Arguments to create many Timelines.
     * @example
     * // Create many Timelines
     * const timeline = await prisma.timeline.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends TimelineCreateManyArgs>(args?: SelectSubset<T, TimelineCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many Timelines and returns the data saved in the database.
     * @param {TimelineCreateManyAndReturnArgs} args - Arguments to create many Timelines.
     * @example
     * // Create many Timelines
     * const timeline = await prisma.timeline.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many Timelines and only return the `id`
     * const timelineWithIdOnly = await prisma.timeline.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends TimelineCreateManyAndReturnArgs>(args?: SelectSubset<T, TimelineCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a Timeline.
     * @param {TimelineDeleteArgs} args - Arguments to delete one Timeline.
     * @example
     * // Delete one Timeline
     * const Timeline = await prisma.timeline.delete({
     *   where: {
     *     // ... filter to delete one Timeline
     *   }
     * })
     * 
     */
    delete<T extends TimelineDeleteArgs>(args: SelectSubset<T, TimelineDeleteArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one Timeline.
     * @param {TimelineUpdateArgs} args - Arguments to update one Timeline.
     * @example
     * // Update one Timeline
     * const timeline = await prisma.timeline.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends TimelineUpdateArgs>(args: SelectSubset<T, TimelineUpdateArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more Timelines.
     * @param {TimelineDeleteManyArgs} args - Arguments to filter Timelines to delete.
     * @example
     * // Delete a few Timelines
     * const { count } = await prisma.timeline.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends TimelineDeleteManyArgs>(args?: SelectSubset<T, TimelineDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Timelines.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many Timelines
     * const timeline = await prisma.timeline.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends TimelineUpdateManyArgs>(args: SelectSubset<T, TimelineUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more Timelines and returns the data updated in the database.
     * @param {TimelineUpdateManyAndReturnArgs} args - Arguments to update many Timelines.
     * @example
     * // Update many Timelines
     * const timeline = await prisma.timeline.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more Timelines and only return the `id`
     * const timelineWithIdOnly = await prisma.timeline.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends TimelineUpdateManyAndReturnArgs>(args: SelectSubset<T, TimelineUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one Timeline.
     * @param {TimelineUpsertArgs} args - Arguments to update or create a Timeline.
     * @example
     * // Update or create a Timeline
     * const timeline = await prisma.timeline.upsert({
     *   create: {
     *     // ... data to create a Timeline
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the Timeline we want to update
     *   }
     * })
     */
    upsert<T extends TimelineUpsertArgs>(args: SelectSubset<T, TimelineUpsertArgs<ExtArgs>>): Prisma__TimelineClient<$Result.GetResult<Prisma.$TimelinePayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of Timelines.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineCountArgs} args - Arguments to filter Timelines to count.
     * @example
     * // Count the number of Timelines
     * const count = await prisma.timeline.count({
     *   where: {
     *     // ... the filter for the Timelines we want to count
     *   }
     * })
    **/
    count<T extends TimelineCountArgs>(
      args?: Subset<T, TimelineCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], TimelineCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a Timeline.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends TimelineAggregateArgs>(args: Subset<T, TimelineAggregateArgs>): Prisma.PrismaPromise<GetTimelineAggregateType<T>>

    /**
     * Group by Timeline.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {TimelineGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends TimelineGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: TimelineGroupByArgs['orderBy'] }
        : { orderBy?: TimelineGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, TimelineGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetTimelineGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the Timeline model
   */
  readonly fields: TimelineFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for Timeline.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__TimelineClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    business<T extends BusinessDefaultArgs<ExtArgs> = {}>(args?: Subset<T, BusinessDefaultArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the Timeline model
   */
  interface TimelineFieldRefs {
    readonly id: FieldRef<"Timeline", 'Int'>
    readonly businessId: FieldRef<"Timeline", 'Int'>
    readonly userId: FieldRef<"Timeline", 'Int'>
    readonly type: FieldRef<"Timeline", 'TimelineType'>
    readonly content: FieldRef<"Timeline", 'String'>
    readonly source: FieldRef<"Timeline", 'String'>
    readonly nextFollowUp: FieldRef<"Timeline", 'DateTime'>
    readonly createdAt: FieldRef<"Timeline", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * Timeline findUnique
   */
  export type TimelineFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter, which Timeline to fetch.
     */
    where: TimelineWhereUniqueInput
  }

  /**
   * Timeline findUniqueOrThrow
   */
  export type TimelineFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter, which Timeline to fetch.
     */
    where: TimelineWhereUniqueInput
  }

  /**
   * Timeline findFirst
   */
  export type TimelineFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter, which Timeline to fetch.
     */
    where?: TimelineWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Timelines to fetch.
     */
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Timelines.
     */
    cursor?: TimelineWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Timelines from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Timelines.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Timelines.
     */
    distinct?: TimelineScalarFieldEnum | TimelineScalarFieldEnum[]
  }

  /**
   * Timeline findFirstOrThrow
   */
  export type TimelineFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter, which Timeline to fetch.
     */
    where?: TimelineWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Timelines to fetch.
     */
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for Timelines.
     */
    cursor?: TimelineWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Timelines from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Timelines.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Timelines.
     */
    distinct?: TimelineScalarFieldEnum | TimelineScalarFieldEnum[]
  }

  /**
   * Timeline findMany
   */
  export type TimelineFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter, which Timelines to fetch.
     */
    where?: TimelineWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of Timelines to fetch.
     */
    orderBy?: TimelineOrderByWithRelationInput | TimelineOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing Timelines.
     */
    cursor?: TimelineWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` Timelines from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` Timelines.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of Timelines.
     */
    distinct?: TimelineScalarFieldEnum | TimelineScalarFieldEnum[]
  }

  /**
   * Timeline create
   */
  export type TimelineCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * The data needed to create a Timeline.
     */
    data: XOR<TimelineCreateInput, TimelineUncheckedCreateInput>
  }

  /**
   * Timeline createMany
   */
  export type TimelineCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many Timelines.
     */
    data: TimelineCreateManyInput | TimelineCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * Timeline createManyAndReturn
   */
  export type TimelineCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * The data used to create many Timelines.
     */
    data: TimelineCreateManyInput | TimelineCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * Timeline update
   */
  export type TimelineUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * The data needed to update a Timeline.
     */
    data: XOR<TimelineUpdateInput, TimelineUncheckedUpdateInput>
    /**
     * Choose, which Timeline to update.
     */
    where: TimelineWhereUniqueInput
  }

  /**
   * Timeline updateMany
   */
  export type TimelineUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update Timelines.
     */
    data: XOR<TimelineUpdateManyMutationInput, TimelineUncheckedUpdateManyInput>
    /**
     * Filter which Timelines to update
     */
    where?: TimelineWhereInput
    /**
     * Limit how many Timelines to update.
     */
    limit?: number
  }

  /**
   * Timeline updateManyAndReturn
   */
  export type TimelineUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * The data used to update Timelines.
     */
    data: XOR<TimelineUpdateManyMutationInput, TimelineUncheckedUpdateManyInput>
    /**
     * Filter which Timelines to update
     */
    where?: TimelineWhereInput
    /**
     * Limit how many Timelines to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * Timeline upsert
   */
  export type TimelineUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * The filter to search for the Timeline to update in case it exists.
     */
    where: TimelineWhereUniqueInput
    /**
     * In case the Timeline found by the `where` argument doesn't exist, create a new Timeline with this data.
     */
    create: XOR<TimelineCreateInput, TimelineUncheckedCreateInput>
    /**
     * In case the Timeline was found with the provided `where` argument, update it with this data.
     */
    update: XOR<TimelineUpdateInput, TimelineUncheckedUpdateInput>
  }

  /**
   * Timeline delete
   */
  export type TimelineDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
    /**
     * Filter which Timeline to delete.
     */
    where: TimelineWhereUniqueInput
  }

  /**
   * Timeline deleteMany
   */
  export type TimelineDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which Timelines to delete
     */
    where?: TimelineWhereInput
    /**
     * Limit how many Timelines to delete.
     */
    limit?: number
  }

  /**
   * Timeline without action
   */
  export type TimelineDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the Timeline
     */
    select?: TimelineSelect<ExtArgs> | null
    /**
     * Omit specific fields from the Timeline
     */
    omit?: TimelineOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: TimelineInclude<ExtArgs> | null
  }


  /**
   * Model AutosenderConfig
   */

  export type AggregateAutosenderConfig = {
    _count: AutosenderConfigCountAggregateOutputType | null
    _avg: AutosenderConfigAvgAggregateOutputType | null
    _sum: AutosenderConfigSumAggregateOutputType | null
    _min: AutosenderConfigMinAggregateOutputType | null
    _max: AutosenderConfigMaxAggregateOutputType | null
  }

  export type AutosenderConfigAvgAggregateOutputType = {
    id: number | null
    userId: number | null
  }

  export type AutosenderConfigSumAggregateOutputType = {
    id: number | null
    userId: number | null
  }

  export type AutosenderConfigMinAggregateOutputType = {
    id: number | null
    userId: number | null
    channelId: string | null
    apiToken: string | null
    messageTemplate: string | null
    businessType: string | null
    demoUrl: string | null
    isActive: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AutosenderConfigMaxAggregateOutputType = {
    id: number | null
    userId: number | null
    channelId: string | null
    apiToken: string | null
    messageTemplate: string | null
    businessType: string | null
    demoUrl: string | null
    isActive: boolean | null
    createdAt: Date | null
    updatedAt: Date | null
  }

  export type AutosenderConfigCountAggregateOutputType = {
    id: number
    userId: number
    channelId: number
    apiToken: number
    messageTemplate: number
    businessType: number
    demoUrl: number
    isActive: number
    createdAt: number
    updatedAt: number
    _all: number
  }


  export type AutosenderConfigAvgAggregateInputType = {
    id?: true
    userId?: true
  }

  export type AutosenderConfigSumAggregateInputType = {
    id?: true
    userId?: true
  }

  export type AutosenderConfigMinAggregateInputType = {
    id?: true
    userId?: true
    channelId?: true
    apiToken?: true
    messageTemplate?: true
    businessType?: true
    demoUrl?: true
    isActive?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AutosenderConfigMaxAggregateInputType = {
    id?: true
    userId?: true
    channelId?: true
    apiToken?: true
    messageTemplate?: true
    businessType?: true
    demoUrl?: true
    isActive?: true
    createdAt?: true
    updatedAt?: true
  }

  export type AutosenderConfigCountAggregateInputType = {
    id?: true
    userId?: true
    channelId?: true
    apiToken?: true
    messageTemplate?: true
    businessType?: true
    demoUrl?: true
    isActive?: true
    createdAt?: true
    updatedAt?: true
    _all?: true
  }

  export type AutosenderConfigAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AutosenderConfig to aggregate.
     */
    where?: AutosenderConfigWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderConfigs to fetch.
     */
    orderBy?: AutosenderConfigOrderByWithRelationInput | AutosenderConfigOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AutosenderConfigWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderConfigs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderConfigs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AutosenderConfigs
    **/
    _count?: true | AutosenderConfigCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: AutosenderConfigAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: AutosenderConfigSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AutosenderConfigMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AutosenderConfigMaxAggregateInputType
  }

  export type GetAutosenderConfigAggregateType<T extends AutosenderConfigAggregateArgs> = {
        [P in keyof T & keyof AggregateAutosenderConfig]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAutosenderConfig[P]>
      : GetScalarType<T[P], AggregateAutosenderConfig[P]>
  }




  export type AutosenderConfigGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AutosenderConfigWhereInput
    orderBy?: AutosenderConfigOrderByWithAggregationInput | AutosenderConfigOrderByWithAggregationInput[]
    by: AutosenderConfigScalarFieldEnum[] | AutosenderConfigScalarFieldEnum
    having?: AutosenderConfigScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AutosenderConfigCountAggregateInputType | true
    _avg?: AutosenderConfigAvgAggregateInputType
    _sum?: AutosenderConfigSumAggregateInputType
    _min?: AutosenderConfigMinAggregateInputType
    _max?: AutosenderConfigMaxAggregateInputType
  }

  export type AutosenderConfigGroupByOutputType = {
    id: number
    userId: number
    channelId: string
    apiToken: string
    messageTemplate: string | null
    businessType: string | null
    demoUrl: string | null
    isActive: boolean
    createdAt: Date
    updatedAt: Date
    _count: AutosenderConfigCountAggregateOutputType | null
    _avg: AutosenderConfigAvgAggregateOutputType | null
    _sum: AutosenderConfigSumAggregateOutputType | null
    _min: AutosenderConfigMinAggregateOutputType | null
    _max: AutosenderConfigMaxAggregateOutputType | null
  }

  type GetAutosenderConfigGroupByPayload<T extends AutosenderConfigGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AutosenderConfigGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AutosenderConfigGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AutosenderConfigGroupByOutputType[P]>
            : GetScalarType<T[P], AutosenderConfigGroupByOutputType[P]>
        }
      >
    >


  export type AutosenderConfigSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    channelId?: boolean
    apiToken?: boolean
    messageTemplate?: boolean
    businessType?: boolean
    demoUrl?: boolean
    isActive?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderConfig"]>

  export type AutosenderConfigSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    channelId?: boolean
    apiToken?: boolean
    messageTemplate?: boolean
    businessType?: boolean
    demoUrl?: boolean
    isActive?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderConfig"]>

  export type AutosenderConfigSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    userId?: boolean
    channelId?: boolean
    apiToken?: boolean
    messageTemplate?: boolean
    businessType?: boolean
    demoUrl?: boolean
    isActive?: boolean
    createdAt?: boolean
    updatedAt?: boolean
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderConfig"]>

  export type AutosenderConfigSelectScalar = {
    id?: boolean
    userId?: boolean
    channelId?: boolean
    apiToken?: boolean
    messageTemplate?: boolean
    businessType?: boolean
    demoUrl?: boolean
    isActive?: boolean
    createdAt?: boolean
    updatedAt?: boolean
  }

  export type AutosenderConfigOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "userId" | "channelId" | "apiToken" | "messageTemplate" | "businessType" | "demoUrl" | "isActive" | "createdAt" | "updatedAt", ExtArgs["result"]["autosenderConfig"]>
  export type AutosenderConfigInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type AutosenderConfigIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type AutosenderConfigIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $AutosenderConfigPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AutosenderConfig"
    objects: {
      user: Prisma.$UserPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      userId: number
      channelId: string
      apiToken: string
      messageTemplate: string | null
      businessType: string | null
      demoUrl: string | null
      isActive: boolean
      createdAt: Date
      updatedAt: Date
    }, ExtArgs["result"]["autosenderConfig"]>
    composites: {}
  }

  type AutosenderConfigGetPayload<S extends boolean | null | undefined | AutosenderConfigDefaultArgs> = $Result.GetResult<Prisma.$AutosenderConfigPayload, S>

  type AutosenderConfigCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<AutosenderConfigFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: AutosenderConfigCountAggregateInputType | true
    }

  export interface AutosenderConfigDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AutosenderConfig'], meta: { name: 'AutosenderConfig' } }
    /**
     * Find zero or one AutosenderConfig that matches the filter.
     * @param {AutosenderConfigFindUniqueArgs} args - Arguments to find a AutosenderConfig
     * @example
     * // Get one AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AutosenderConfigFindUniqueArgs>(args: SelectSubset<T, AutosenderConfigFindUniqueArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one AutosenderConfig that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {AutosenderConfigFindUniqueOrThrowArgs} args - Arguments to find a AutosenderConfig
     * @example
     * // Get one AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AutosenderConfigFindUniqueOrThrowArgs>(args: SelectSubset<T, AutosenderConfigFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AutosenderConfig that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigFindFirstArgs} args - Arguments to find a AutosenderConfig
     * @example
     * // Get one AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AutosenderConfigFindFirstArgs>(args?: SelectSubset<T, AutosenderConfigFindFirstArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AutosenderConfig that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigFindFirstOrThrowArgs} args - Arguments to find a AutosenderConfig
     * @example
     * // Get one AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AutosenderConfigFindFirstOrThrowArgs>(args?: SelectSubset<T, AutosenderConfigFindFirstOrThrowArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more AutosenderConfigs that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AutosenderConfigs
     * const autosenderConfigs = await prisma.autosenderConfig.findMany()
     * 
     * // Get first 10 AutosenderConfigs
     * const autosenderConfigs = await prisma.autosenderConfig.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const autosenderConfigWithIdOnly = await prisma.autosenderConfig.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AutosenderConfigFindManyArgs>(args?: SelectSubset<T, AutosenderConfigFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a AutosenderConfig.
     * @param {AutosenderConfigCreateArgs} args - Arguments to create a AutosenderConfig.
     * @example
     * // Create one AutosenderConfig
     * const AutosenderConfig = await prisma.autosenderConfig.create({
     *   data: {
     *     // ... data to create a AutosenderConfig
     *   }
     * })
     * 
     */
    create<T extends AutosenderConfigCreateArgs>(args: SelectSubset<T, AutosenderConfigCreateArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many AutosenderConfigs.
     * @param {AutosenderConfigCreateManyArgs} args - Arguments to create many AutosenderConfigs.
     * @example
     * // Create many AutosenderConfigs
     * const autosenderConfig = await prisma.autosenderConfig.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AutosenderConfigCreateManyArgs>(args?: SelectSubset<T, AutosenderConfigCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AutosenderConfigs and returns the data saved in the database.
     * @param {AutosenderConfigCreateManyAndReturnArgs} args - Arguments to create many AutosenderConfigs.
     * @example
     * // Create many AutosenderConfigs
     * const autosenderConfig = await prisma.autosenderConfig.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AutosenderConfigs and only return the `id`
     * const autosenderConfigWithIdOnly = await prisma.autosenderConfig.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AutosenderConfigCreateManyAndReturnArgs>(args?: SelectSubset<T, AutosenderConfigCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a AutosenderConfig.
     * @param {AutosenderConfigDeleteArgs} args - Arguments to delete one AutosenderConfig.
     * @example
     * // Delete one AutosenderConfig
     * const AutosenderConfig = await prisma.autosenderConfig.delete({
     *   where: {
     *     // ... filter to delete one AutosenderConfig
     *   }
     * })
     * 
     */
    delete<T extends AutosenderConfigDeleteArgs>(args: SelectSubset<T, AutosenderConfigDeleteArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one AutosenderConfig.
     * @param {AutosenderConfigUpdateArgs} args - Arguments to update one AutosenderConfig.
     * @example
     * // Update one AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AutosenderConfigUpdateArgs>(args: SelectSubset<T, AutosenderConfigUpdateArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more AutosenderConfigs.
     * @param {AutosenderConfigDeleteManyArgs} args - Arguments to filter AutosenderConfigs to delete.
     * @example
     * // Delete a few AutosenderConfigs
     * const { count } = await prisma.autosenderConfig.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AutosenderConfigDeleteManyArgs>(args?: SelectSubset<T, AutosenderConfigDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AutosenderConfigs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AutosenderConfigs
     * const autosenderConfig = await prisma.autosenderConfig.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AutosenderConfigUpdateManyArgs>(args: SelectSubset<T, AutosenderConfigUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AutosenderConfigs and returns the data updated in the database.
     * @param {AutosenderConfigUpdateManyAndReturnArgs} args - Arguments to update many AutosenderConfigs.
     * @example
     * // Update many AutosenderConfigs
     * const autosenderConfig = await prisma.autosenderConfig.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more AutosenderConfigs and only return the `id`
     * const autosenderConfigWithIdOnly = await prisma.autosenderConfig.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends AutosenderConfigUpdateManyAndReturnArgs>(args: SelectSubset<T, AutosenderConfigUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one AutosenderConfig.
     * @param {AutosenderConfigUpsertArgs} args - Arguments to update or create a AutosenderConfig.
     * @example
     * // Update or create a AutosenderConfig
     * const autosenderConfig = await prisma.autosenderConfig.upsert({
     *   create: {
     *     // ... data to create a AutosenderConfig
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AutosenderConfig we want to update
     *   }
     * })
     */
    upsert<T extends AutosenderConfigUpsertArgs>(args: SelectSubset<T, AutosenderConfigUpsertArgs<ExtArgs>>): Prisma__AutosenderConfigClient<$Result.GetResult<Prisma.$AutosenderConfigPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of AutosenderConfigs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigCountArgs} args - Arguments to filter AutosenderConfigs to count.
     * @example
     * // Count the number of AutosenderConfigs
     * const count = await prisma.autosenderConfig.count({
     *   where: {
     *     // ... the filter for the AutosenderConfigs we want to count
     *   }
     * })
    **/
    count<T extends AutosenderConfigCountArgs>(
      args?: Subset<T, AutosenderConfigCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AutosenderConfigCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AutosenderConfig.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AutosenderConfigAggregateArgs>(args: Subset<T, AutosenderConfigAggregateArgs>): Prisma.PrismaPromise<GetAutosenderConfigAggregateType<T>>

    /**
     * Group by AutosenderConfig.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderConfigGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AutosenderConfigGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AutosenderConfigGroupByArgs['orderBy'] }
        : { orderBy?: AutosenderConfigGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AutosenderConfigGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAutosenderConfigGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AutosenderConfig model
   */
  readonly fields: AutosenderConfigFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AutosenderConfig.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AutosenderConfigClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AutosenderConfig model
   */
  interface AutosenderConfigFieldRefs {
    readonly id: FieldRef<"AutosenderConfig", 'Int'>
    readonly userId: FieldRef<"AutosenderConfig", 'Int'>
    readonly channelId: FieldRef<"AutosenderConfig", 'String'>
    readonly apiToken: FieldRef<"AutosenderConfig", 'String'>
    readonly messageTemplate: FieldRef<"AutosenderConfig", 'String'>
    readonly businessType: FieldRef<"AutosenderConfig", 'String'>
    readonly demoUrl: FieldRef<"AutosenderConfig", 'String'>
    readonly isActive: FieldRef<"AutosenderConfig", 'Boolean'>
    readonly createdAt: FieldRef<"AutosenderConfig", 'DateTime'>
    readonly updatedAt: FieldRef<"AutosenderConfig", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AutosenderConfig findUnique
   */
  export type AutosenderConfigFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderConfig to fetch.
     */
    where: AutosenderConfigWhereUniqueInput
  }

  /**
   * AutosenderConfig findUniqueOrThrow
   */
  export type AutosenderConfigFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderConfig to fetch.
     */
    where: AutosenderConfigWhereUniqueInput
  }

  /**
   * AutosenderConfig findFirst
   */
  export type AutosenderConfigFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderConfig to fetch.
     */
    where?: AutosenderConfigWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderConfigs to fetch.
     */
    orderBy?: AutosenderConfigOrderByWithRelationInput | AutosenderConfigOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AutosenderConfigs.
     */
    cursor?: AutosenderConfigWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderConfigs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderConfigs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderConfigs.
     */
    distinct?: AutosenderConfigScalarFieldEnum | AutosenderConfigScalarFieldEnum[]
  }

  /**
   * AutosenderConfig findFirstOrThrow
   */
  export type AutosenderConfigFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderConfig to fetch.
     */
    where?: AutosenderConfigWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderConfigs to fetch.
     */
    orderBy?: AutosenderConfigOrderByWithRelationInput | AutosenderConfigOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AutosenderConfigs.
     */
    cursor?: AutosenderConfigWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderConfigs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderConfigs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderConfigs.
     */
    distinct?: AutosenderConfigScalarFieldEnum | AutosenderConfigScalarFieldEnum[]
  }

  /**
   * AutosenderConfig findMany
   */
  export type AutosenderConfigFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderConfigs to fetch.
     */
    where?: AutosenderConfigWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderConfigs to fetch.
     */
    orderBy?: AutosenderConfigOrderByWithRelationInput | AutosenderConfigOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AutosenderConfigs.
     */
    cursor?: AutosenderConfigWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderConfigs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderConfigs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderConfigs.
     */
    distinct?: AutosenderConfigScalarFieldEnum | AutosenderConfigScalarFieldEnum[]
  }

  /**
   * AutosenderConfig create
   */
  export type AutosenderConfigCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * The data needed to create a AutosenderConfig.
     */
    data: XOR<AutosenderConfigCreateInput, AutosenderConfigUncheckedCreateInput>
  }

  /**
   * AutosenderConfig createMany
   */
  export type AutosenderConfigCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AutosenderConfigs.
     */
    data: AutosenderConfigCreateManyInput | AutosenderConfigCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AutosenderConfig createManyAndReturn
   */
  export type AutosenderConfigCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * The data used to create many AutosenderConfigs.
     */
    data: AutosenderConfigCreateManyInput | AutosenderConfigCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AutosenderConfig update
   */
  export type AutosenderConfigUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * The data needed to update a AutosenderConfig.
     */
    data: XOR<AutosenderConfigUpdateInput, AutosenderConfigUncheckedUpdateInput>
    /**
     * Choose, which AutosenderConfig to update.
     */
    where: AutosenderConfigWhereUniqueInput
  }

  /**
   * AutosenderConfig updateMany
   */
  export type AutosenderConfigUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AutosenderConfigs.
     */
    data: XOR<AutosenderConfigUpdateManyMutationInput, AutosenderConfigUncheckedUpdateManyInput>
    /**
     * Filter which AutosenderConfigs to update
     */
    where?: AutosenderConfigWhereInput
    /**
     * Limit how many AutosenderConfigs to update.
     */
    limit?: number
  }

  /**
   * AutosenderConfig updateManyAndReturn
   */
  export type AutosenderConfigUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * The data used to update AutosenderConfigs.
     */
    data: XOR<AutosenderConfigUpdateManyMutationInput, AutosenderConfigUncheckedUpdateManyInput>
    /**
     * Filter which AutosenderConfigs to update
     */
    where?: AutosenderConfigWhereInput
    /**
     * Limit how many AutosenderConfigs to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * AutosenderConfig upsert
   */
  export type AutosenderConfigUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * The filter to search for the AutosenderConfig to update in case it exists.
     */
    where: AutosenderConfigWhereUniqueInput
    /**
     * In case the AutosenderConfig found by the `where` argument doesn't exist, create a new AutosenderConfig with this data.
     */
    create: XOR<AutosenderConfigCreateInput, AutosenderConfigUncheckedCreateInput>
    /**
     * In case the AutosenderConfig was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AutosenderConfigUpdateInput, AutosenderConfigUncheckedUpdateInput>
  }

  /**
   * AutosenderConfig delete
   */
  export type AutosenderConfigDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
    /**
     * Filter which AutosenderConfig to delete.
     */
    where: AutosenderConfigWhereUniqueInput
  }

  /**
   * AutosenderConfig deleteMany
   */
  export type AutosenderConfigDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AutosenderConfigs to delete
     */
    where?: AutosenderConfigWhereInput
    /**
     * Limit how many AutosenderConfigs to delete.
     */
    limit?: number
  }

  /**
   * AutosenderConfig without action
   */
  export type AutosenderConfigDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderConfig
     */
    select?: AutosenderConfigSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderConfig
     */
    omit?: AutosenderConfigOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderConfigInclude<ExtArgs> | null
  }


  /**
   * Model AutosenderLog
   */

  export type AggregateAutosenderLog = {
    _count: AutosenderLogCountAggregateOutputType | null
    _avg: AutosenderLogAvgAggregateOutputType | null
    _sum: AutosenderLogSumAggregateOutputType | null
    _min: AutosenderLogMinAggregateOutputType | null
    _max: AutosenderLogMaxAggregateOutputType | null
  }

  export type AutosenderLogAvgAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
  }

  export type AutosenderLogSumAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
  }

  export type AutosenderLogMinAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
    phone: string | null
    message: string | null
    status: string | null
    error: string | null
    createdAt: Date | null
  }

  export type AutosenderLogMaxAggregateOutputType = {
    id: number | null
    businessId: number | null
    userId: number | null
    phone: string | null
    message: string | null
    status: string | null
    error: string | null
    createdAt: Date | null
  }

  export type AutosenderLogCountAggregateOutputType = {
    id: number
    businessId: number
    userId: number
    phone: number
    message: number
    status: number
    error: number
    createdAt: number
    _all: number
  }


  export type AutosenderLogAvgAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
  }

  export type AutosenderLogSumAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
  }

  export type AutosenderLogMinAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    phone?: true
    message?: true
    status?: true
    error?: true
    createdAt?: true
  }

  export type AutosenderLogMaxAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    phone?: true
    message?: true
    status?: true
    error?: true
    createdAt?: true
  }

  export type AutosenderLogCountAggregateInputType = {
    id?: true
    businessId?: true
    userId?: true
    phone?: true
    message?: true
    status?: true
    error?: true
    createdAt?: true
    _all?: true
  }

  export type AutosenderLogAggregateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AutosenderLog to aggregate.
     */
    where?: AutosenderLogWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderLogs to fetch.
     */
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the start position
     */
    cursor?: AutosenderLogWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderLogs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderLogs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Count returned AutosenderLogs
    **/
    _count?: true | AutosenderLogCountAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to average
    **/
    _avg?: AutosenderLogAvgAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to sum
    **/
    _sum?: AutosenderLogSumAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the minimum value
    **/
    _min?: AutosenderLogMinAggregateInputType
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/aggregations Aggregation Docs}
     * 
     * Select which fields to find the maximum value
    **/
    _max?: AutosenderLogMaxAggregateInputType
  }

  export type GetAutosenderLogAggregateType<T extends AutosenderLogAggregateArgs> = {
        [P in keyof T & keyof AggregateAutosenderLog]: P extends '_count' | 'count'
      ? T[P] extends true
        ? number
        : GetScalarType<T[P], AggregateAutosenderLog[P]>
      : GetScalarType<T[P], AggregateAutosenderLog[P]>
  }




  export type AutosenderLogGroupByArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    where?: AutosenderLogWhereInput
    orderBy?: AutosenderLogOrderByWithAggregationInput | AutosenderLogOrderByWithAggregationInput[]
    by: AutosenderLogScalarFieldEnum[] | AutosenderLogScalarFieldEnum
    having?: AutosenderLogScalarWhereWithAggregatesInput
    take?: number
    skip?: number
    _count?: AutosenderLogCountAggregateInputType | true
    _avg?: AutosenderLogAvgAggregateInputType
    _sum?: AutosenderLogSumAggregateInputType
    _min?: AutosenderLogMinAggregateInputType
    _max?: AutosenderLogMaxAggregateInputType
  }

  export type AutosenderLogGroupByOutputType = {
    id: number
    businessId: number
    userId: number
    phone: string
    message: string
    status: string
    error: string | null
    createdAt: Date
    _count: AutosenderLogCountAggregateOutputType | null
    _avg: AutosenderLogAvgAggregateOutputType | null
    _sum: AutosenderLogSumAggregateOutputType | null
    _min: AutosenderLogMinAggregateOutputType | null
    _max: AutosenderLogMaxAggregateOutputType | null
  }

  type GetAutosenderLogGroupByPayload<T extends AutosenderLogGroupByArgs> = Prisma.PrismaPromise<
    Array<
      PickEnumerable<AutosenderLogGroupByOutputType, T['by']> &
        {
          [P in ((keyof T) & (keyof AutosenderLogGroupByOutputType))]: P extends '_count'
            ? T[P] extends boolean
              ? number
              : GetScalarType<T[P], AutosenderLogGroupByOutputType[P]>
            : GetScalarType<T[P], AutosenderLogGroupByOutputType[P]>
        }
      >
    >


  export type AutosenderLogSelect<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    phone?: boolean
    message?: boolean
    status?: boolean
    error?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderLog"]>

  export type AutosenderLogSelectCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    phone?: boolean
    message?: boolean
    status?: boolean
    error?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderLog"]>

  export type AutosenderLogSelectUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetSelect<{
    id?: boolean
    businessId?: boolean
    userId?: boolean
    phone?: boolean
    message?: boolean
    status?: boolean
    error?: boolean
    createdAt?: boolean
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }, ExtArgs["result"]["autosenderLog"]>

  export type AutosenderLogSelectScalar = {
    id?: boolean
    businessId?: boolean
    userId?: boolean
    phone?: boolean
    message?: boolean
    status?: boolean
    error?: boolean
    createdAt?: boolean
  }

  export type AutosenderLogOmit<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = $Extensions.GetOmit<"id" | "businessId" | "userId" | "phone" | "message" | "status" | "error" | "createdAt", ExtArgs["result"]["autosenderLog"]>
  export type AutosenderLogInclude<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type AutosenderLogIncludeCreateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }
  export type AutosenderLogIncludeUpdateManyAndReturn<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    business?: boolean | BusinessDefaultArgs<ExtArgs>
    user?: boolean | UserDefaultArgs<ExtArgs>
  }

  export type $AutosenderLogPayload<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    name: "AutosenderLog"
    objects: {
      business: Prisma.$BusinessPayload<ExtArgs>
      user: Prisma.$UserPayload<ExtArgs>
    }
    scalars: $Extensions.GetPayloadResult<{
      id: number
      businessId: number
      userId: number
      phone: string
      message: string
      status: string
      error: string | null
      createdAt: Date
    }, ExtArgs["result"]["autosenderLog"]>
    composites: {}
  }

  type AutosenderLogGetPayload<S extends boolean | null | undefined | AutosenderLogDefaultArgs> = $Result.GetResult<Prisma.$AutosenderLogPayload, S>

  type AutosenderLogCountArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> =
    Omit<AutosenderLogFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
      select?: AutosenderLogCountAggregateInputType | true
    }

  export interface AutosenderLogDelegate<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: { types: Prisma.TypeMap<ExtArgs>['model']['AutosenderLog'], meta: { name: 'AutosenderLog' } }
    /**
     * Find zero or one AutosenderLog that matches the filter.
     * @param {AutosenderLogFindUniqueArgs} args - Arguments to find a AutosenderLog
     * @example
     * // Get one AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.findUnique({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUnique<T extends AutosenderLogFindUniqueArgs>(args: SelectSubset<T, AutosenderLogFindUniqueArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find one AutosenderLog that matches the filter or throw an error with `error.code='P2025'`
     * if no matches were found.
     * @param {AutosenderLogFindUniqueOrThrowArgs} args - Arguments to find a AutosenderLog
     * @example
     * // Get one AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.findUniqueOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findUniqueOrThrow<T extends AutosenderLogFindUniqueOrThrowArgs>(args: SelectSubset<T, AutosenderLogFindUniqueOrThrowArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AutosenderLog that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogFindFirstArgs} args - Arguments to find a AutosenderLog
     * @example
     * // Get one AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.findFirst({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirst<T extends AutosenderLogFindFirstArgs>(args?: SelectSubset<T, AutosenderLogFindFirstArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>

    /**
     * Find the first AutosenderLog that matches the filter or
     * throw `PrismaKnownClientError` with `P2025` code if no matches were found.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogFindFirstOrThrowArgs} args - Arguments to find a AutosenderLog
     * @example
     * // Get one AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.findFirstOrThrow({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     */
    findFirstOrThrow<T extends AutosenderLogFindFirstOrThrowArgs>(args?: SelectSubset<T, AutosenderLogFindFirstOrThrowArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Find zero or more AutosenderLogs that matches the filter.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogFindManyArgs} args - Arguments to filter and select certain fields only.
     * @example
     * // Get all AutosenderLogs
     * const autosenderLogs = await prisma.autosenderLog.findMany()
     * 
     * // Get first 10 AutosenderLogs
     * const autosenderLogs = await prisma.autosenderLog.findMany({ take: 10 })
     * 
     * // Only select the `id`
     * const autosenderLogWithIdOnly = await prisma.autosenderLog.findMany({ select: { id: true } })
     * 
     */
    findMany<T extends AutosenderLogFindManyArgs>(args?: SelectSubset<T, AutosenderLogFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>

    /**
     * Create a AutosenderLog.
     * @param {AutosenderLogCreateArgs} args - Arguments to create a AutosenderLog.
     * @example
     * // Create one AutosenderLog
     * const AutosenderLog = await prisma.autosenderLog.create({
     *   data: {
     *     // ... data to create a AutosenderLog
     *   }
     * })
     * 
     */
    create<T extends AutosenderLogCreateArgs>(args: SelectSubset<T, AutosenderLogCreateArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Create many AutosenderLogs.
     * @param {AutosenderLogCreateManyArgs} args - Arguments to create many AutosenderLogs.
     * @example
     * // Create many AutosenderLogs
     * const autosenderLog = await prisma.autosenderLog.createMany({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     *     
     */
    createMany<T extends AutosenderLogCreateManyArgs>(args?: SelectSubset<T, AutosenderLogCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Create many AutosenderLogs and returns the data saved in the database.
     * @param {AutosenderLogCreateManyAndReturnArgs} args - Arguments to create many AutosenderLogs.
     * @example
     * // Create many AutosenderLogs
     * const autosenderLog = await prisma.autosenderLog.createManyAndReturn({
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Create many AutosenderLogs and only return the `id`
     * const autosenderLogWithIdOnly = await prisma.autosenderLog.createManyAndReturn({
     *   select: { id: true },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    createManyAndReturn<T extends AutosenderLogCreateManyAndReturnArgs>(args?: SelectSubset<T, AutosenderLogCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>

    /**
     * Delete a AutosenderLog.
     * @param {AutosenderLogDeleteArgs} args - Arguments to delete one AutosenderLog.
     * @example
     * // Delete one AutosenderLog
     * const AutosenderLog = await prisma.autosenderLog.delete({
     *   where: {
     *     // ... filter to delete one AutosenderLog
     *   }
     * })
     * 
     */
    delete<T extends AutosenderLogDeleteArgs>(args: SelectSubset<T, AutosenderLogDeleteArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Update one AutosenderLog.
     * @param {AutosenderLogUpdateArgs} args - Arguments to update one AutosenderLog.
     * @example
     * // Update one AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.update({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    update<T extends AutosenderLogUpdateArgs>(args: SelectSubset<T, AutosenderLogUpdateArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>

    /**
     * Delete zero or more AutosenderLogs.
     * @param {AutosenderLogDeleteManyArgs} args - Arguments to filter AutosenderLogs to delete.
     * @example
     * // Delete a few AutosenderLogs
     * const { count } = await prisma.autosenderLog.deleteMany({
     *   where: {
     *     // ... provide filter here
     *   }
     * })
     * 
     */
    deleteMany<T extends AutosenderLogDeleteManyArgs>(args?: SelectSubset<T, AutosenderLogDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AutosenderLogs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogUpdateManyArgs} args - Arguments to update one or more rows.
     * @example
     * // Update many AutosenderLogs
     * const autosenderLog = await prisma.autosenderLog.updateMany({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: {
     *     // ... provide data here
     *   }
     * })
     * 
     */
    updateMany<T extends AutosenderLogUpdateManyArgs>(args: SelectSubset<T, AutosenderLogUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<BatchPayload>

    /**
     * Update zero or more AutosenderLogs and returns the data updated in the database.
     * @param {AutosenderLogUpdateManyAndReturnArgs} args - Arguments to update many AutosenderLogs.
     * @example
     * // Update many AutosenderLogs
     * const autosenderLog = await prisma.autosenderLog.updateManyAndReturn({
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * 
     * // Update zero or more AutosenderLogs and only return the `id`
     * const autosenderLogWithIdOnly = await prisma.autosenderLog.updateManyAndReturn({
     *   select: { id: true },
     *   where: {
     *     // ... provide filter here
     *   },
     *   data: [
     *     // ... provide data here
     *   ]
     * })
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * 
     */
    updateManyAndReturn<T extends AutosenderLogUpdateManyAndReturnArgs>(args: SelectSubset<T, AutosenderLogUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>

    /**
     * Create or update one AutosenderLog.
     * @param {AutosenderLogUpsertArgs} args - Arguments to update or create a AutosenderLog.
     * @example
     * // Update or create a AutosenderLog
     * const autosenderLog = await prisma.autosenderLog.upsert({
     *   create: {
     *     // ... data to create a AutosenderLog
     *   },
     *   update: {
     *     // ... in case it already exists, update
     *   },
     *   where: {
     *     // ... the filter for the AutosenderLog we want to update
     *   }
     * })
     */
    upsert<T extends AutosenderLogUpsertArgs>(args: SelectSubset<T, AutosenderLogUpsertArgs<ExtArgs>>): Prisma__AutosenderLogClient<$Result.GetResult<Prisma.$AutosenderLogPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>


    /**
     * Count the number of AutosenderLogs.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogCountArgs} args - Arguments to filter AutosenderLogs to count.
     * @example
     * // Count the number of AutosenderLogs
     * const count = await prisma.autosenderLog.count({
     *   where: {
     *     // ... the filter for the AutosenderLogs we want to count
     *   }
     * })
    **/
    count<T extends AutosenderLogCountArgs>(
      args?: Subset<T, AutosenderLogCountArgs>,
    ): Prisma.PrismaPromise<
      T extends $Utils.Record<'select', any>
        ? T['select'] extends true
          ? number
          : GetScalarType<T['select'], AutosenderLogCountAggregateOutputType>
        : number
    >

    /**
     * Allows you to perform aggregations operations on a AutosenderLog.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogAggregateArgs} args - Select which aggregations you would like to apply and on what fields.
     * @example
     * // Ordered by age ascending
     * // Where email contains prisma.io
     * // Limited to the 10 users
     * const aggregations = await prisma.user.aggregate({
     *   _avg: {
     *     age: true,
     *   },
     *   where: {
     *     email: {
     *       contains: "prisma.io",
     *     },
     *   },
     *   orderBy: {
     *     age: "asc",
     *   },
     *   take: 10,
     * })
    **/
    aggregate<T extends AutosenderLogAggregateArgs>(args: Subset<T, AutosenderLogAggregateArgs>): Prisma.PrismaPromise<GetAutosenderLogAggregateType<T>>

    /**
     * Group by AutosenderLog.
     * Note, that providing `undefined` is treated as the value not being there.
     * Read more here: https://pris.ly/d/null-undefined
     * @param {AutosenderLogGroupByArgs} args - Group by arguments.
     * @example
     * // Group by city, order by createdAt, get count
     * const result = await prisma.user.groupBy({
     *   by: ['city', 'createdAt'],
     *   orderBy: {
     *     createdAt: true
     *   },
     *   _count: {
     *     _all: true
     *   },
     * })
     * 
    **/
    groupBy<
      T extends AutosenderLogGroupByArgs,
      HasSelectOrTake extends Or<
        Extends<'skip', Keys<T>>,
        Extends<'take', Keys<T>>
      >,
      OrderByArg extends True extends HasSelectOrTake
        ? { orderBy: AutosenderLogGroupByArgs['orderBy'] }
        : { orderBy?: AutosenderLogGroupByArgs['orderBy'] },
      OrderFields extends ExcludeUnderscoreKeys<Keys<MaybeTupleToUnion<T['orderBy']>>>,
      ByFields extends MaybeTupleToUnion<T['by']>,
      ByValid extends Has<ByFields, OrderFields>,
      HavingFields extends GetHavingFields<T['having']>,
      HavingValid extends Has<ByFields, HavingFields>,
      ByEmpty extends T['by'] extends never[] ? True : False,
      InputErrors extends ByEmpty extends True
      ? `Error: "by" must not be empty.`
      : HavingValid extends False
      ? {
          [P in HavingFields]: P extends ByFields
            ? never
            : P extends string
            ? `Error: Field "${P}" used in "having" needs to be provided in "by".`
            : [
                Error,
                'Field ',
                P,
                ` in "having" needs to be provided in "by"`,
              ]
        }[HavingFields]
      : 'take' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "take", you also need to provide "orderBy"'
      : 'skip' extends Keys<T>
      ? 'orderBy' extends Keys<T>
        ? ByValid extends True
          ? {}
          : {
              [P in OrderFields]: P extends ByFields
                ? never
                : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
            }[OrderFields]
        : 'Error: If you provide "skip", you also need to provide "orderBy"'
      : ByValid extends True
      ? {}
      : {
          [P in OrderFields]: P extends ByFields
            ? never
            : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`
        }[OrderFields]
    >(args: SubsetIntersection<T, AutosenderLogGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetAutosenderLogGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>
  /**
   * Fields of the AutosenderLog model
   */
  readonly fields: AutosenderLogFieldRefs;
  }

  /**
   * The delegate class that acts as a "Promise-like" for AutosenderLog.
   * Why is this prefixed with `Prisma__`?
   * Because we want to prevent naming conflicts as mentioned in
   * https://github.com/prisma/prisma-client-js/issues/707
   */
  export interface Prisma__AutosenderLogClient<T, Null = never, ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise"
    business<T extends BusinessDefaultArgs<ExtArgs> = {}>(args?: Subset<T, BusinessDefaultArgs<ExtArgs>>): Prisma__BusinessClient<$Result.GetResult<Prisma.$BusinessPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    user<T extends UserDefaultArgs<ExtArgs> = {}>(args?: Subset<T, UserDefaultArgs<ExtArgs>>): Prisma__UserClient<$Result.GetResult<Prisma.$UserPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions> | Null, Null, ExtArgs, GlobalOmitOptions>
    /**
     * Attaches callbacks for the resolution and/or rejection of the Promise.
     * @param onfulfilled The callback to execute when the Promise is resolved.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of which ever callback is executed.
     */
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): $Utils.JsPromise<TResult1 | TResult2>
    /**
     * Attaches a callback for only the rejection of the Promise.
     * @param onrejected The callback to execute when the Promise is rejected.
     * @returns A Promise for the completion of the callback.
     */
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): $Utils.JsPromise<T | TResult>
    /**
     * Attaches a callback that is invoked when the Promise is settled (fulfilled or rejected). The
     * resolved value cannot be modified from the callback.
     * @param onfinally The callback to execute when the Promise is settled (fulfilled or rejected).
     * @returns A Promise for the completion of the callback.
     */
    finally(onfinally?: (() => void) | undefined | null): $Utils.JsPromise<T>
  }




  /**
   * Fields of the AutosenderLog model
   */
  interface AutosenderLogFieldRefs {
    readonly id: FieldRef<"AutosenderLog", 'Int'>
    readonly businessId: FieldRef<"AutosenderLog", 'Int'>
    readonly userId: FieldRef<"AutosenderLog", 'Int'>
    readonly phone: FieldRef<"AutosenderLog", 'String'>
    readonly message: FieldRef<"AutosenderLog", 'String'>
    readonly status: FieldRef<"AutosenderLog", 'String'>
    readonly error: FieldRef<"AutosenderLog", 'String'>
    readonly createdAt: FieldRef<"AutosenderLog", 'DateTime'>
  }
    

  // Custom InputTypes
  /**
   * AutosenderLog findUnique
   */
  export type AutosenderLogFindUniqueArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderLog to fetch.
     */
    where: AutosenderLogWhereUniqueInput
  }

  /**
   * AutosenderLog findUniqueOrThrow
   */
  export type AutosenderLogFindUniqueOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderLog to fetch.
     */
    where: AutosenderLogWhereUniqueInput
  }

  /**
   * AutosenderLog findFirst
   */
  export type AutosenderLogFindFirstArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderLog to fetch.
     */
    where?: AutosenderLogWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderLogs to fetch.
     */
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AutosenderLogs.
     */
    cursor?: AutosenderLogWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderLogs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderLogs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderLogs.
     */
    distinct?: AutosenderLogScalarFieldEnum | AutosenderLogScalarFieldEnum[]
  }

  /**
   * AutosenderLog findFirstOrThrow
   */
  export type AutosenderLogFindFirstOrThrowArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderLog to fetch.
     */
    where?: AutosenderLogWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderLogs to fetch.
     */
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for searching for AutosenderLogs.
     */
    cursor?: AutosenderLogWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderLogs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderLogs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderLogs.
     */
    distinct?: AutosenderLogScalarFieldEnum | AutosenderLogScalarFieldEnum[]
  }

  /**
   * AutosenderLog findMany
   */
  export type AutosenderLogFindManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter, which AutosenderLogs to fetch.
     */
    where?: AutosenderLogWhereInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/sorting Sorting Docs}
     * 
     * Determine the order of AutosenderLogs to fetch.
     */
    orderBy?: AutosenderLogOrderByWithRelationInput | AutosenderLogOrderByWithRelationInput[]
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination#cursor-based-pagination Cursor Docs}
     * 
     * Sets the position for listing AutosenderLogs.
     */
    cursor?: AutosenderLogWhereUniqueInput
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Take `±n` AutosenderLogs from the position of the cursor.
     */
    take?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/pagination Pagination Docs}
     * 
     * Skip the first `n` AutosenderLogs.
     */
    skip?: number
    /**
     * {@link https://www.prisma.io/docs/concepts/components/prisma-client/distinct Distinct Docs}
     * 
     * Filter by unique combinations of AutosenderLogs.
     */
    distinct?: AutosenderLogScalarFieldEnum | AutosenderLogScalarFieldEnum[]
  }

  /**
   * AutosenderLog create
   */
  export type AutosenderLogCreateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * The data needed to create a AutosenderLog.
     */
    data: XOR<AutosenderLogCreateInput, AutosenderLogUncheckedCreateInput>
  }

  /**
   * AutosenderLog createMany
   */
  export type AutosenderLogCreateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to create many AutosenderLogs.
     */
    data: AutosenderLogCreateManyInput | AutosenderLogCreateManyInput[]
    skipDuplicates?: boolean
  }

  /**
   * AutosenderLog createManyAndReturn
   */
  export type AutosenderLogCreateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelectCreateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * The data used to create many AutosenderLogs.
     */
    data: AutosenderLogCreateManyInput | AutosenderLogCreateManyInput[]
    skipDuplicates?: boolean
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogIncludeCreateManyAndReturn<ExtArgs> | null
  }

  /**
   * AutosenderLog update
   */
  export type AutosenderLogUpdateArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * The data needed to update a AutosenderLog.
     */
    data: XOR<AutosenderLogUpdateInput, AutosenderLogUncheckedUpdateInput>
    /**
     * Choose, which AutosenderLog to update.
     */
    where: AutosenderLogWhereUniqueInput
  }

  /**
   * AutosenderLog updateMany
   */
  export type AutosenderLogUpdateManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * The data used to update AutosenderLogs.
     */
    data: XOR<AutosenderLogUpdateManyMutationInput, AutosenderLogUncheckedUpdateManyInput>
    /**
     * Filter which AutosenderLogs to update
     */
    where?: AutosenderLogWhereInput
    /**
     * Limit how many AutosenderLogs to update.
     */
    limit?: number
  }

  /**
   * AutosenderLog updateManyAndReturn
   */
  export type AutosenderLogUpdateManyAndReturnArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelectUpdateManyAndReturn<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * The data used to update AutosenderLogs.
     */
    data: XOR<AutosenderLogUpdateManyMutationInput, AutosenderLogUncheckedUpdateManyInput>
    /**
     * Filter which AutosenderLogs to update
     */
    where?: AutosenderLogWhereInput
    /**
     * Limit how many AutosenderLogs to update.
     */
    limit?: number
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogIncludeUpdateManyAndReturn<ExtArgs> | null
  }

  /**
   * AutosenderLog upsert
   */
  export type AutosenderLogUpsertArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * The filter to search for the AutosenderLog to update in case it exists.
     */
    where: AutosenderLogWhereUniqueInput
    /**
     * In case the AutosenderLog found by the `where` argument doesn't exist, create a new AutosenderLog with this data.
     */
    create: XOR<AutosenderLogCreateInput, AutosenderLogUncheckedCreateInput>
    /**
     * In case the AutosenderLog was found with the provided `where` argument, update it with this data.
     */
    update: XOR<AutosenderLogUpdateInput, AutosenderLogUncheckedUpdateInput>
  }

  /**
   * AutosenderLog delete
   */
  export type AutosenderLogDeleteArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
    /**
     * Filter which AutosenderLog to delete.
     */
    where: AutosenderLogWhereUniqueInput
  }

  /**
   * AutosenderLog deleteMany
   */
  export type AutosenderLogDeleteManyArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Filter which AutosenderLogs to delete
     */
    where?: AutosenderLogWhereInput
    /**
     * Limit how many AutosenderLogs to delete.
     */
    limit?: number
  }

  /**
   * AutosenderLog without action
   */
  export type AutosenderLogDefaultArgs<ExtArgs extends $Extensions.InternalArgs = $Extensions.DefaultArgs> = {
    /**
     * Select specific fields to fetch from the AutosenderLog
     */
    select?: AutosenderLogSelect<ExtArgs> | null
    /**
     * Omit specific fields from the AutosenderLog
     */
    omit?: AutosenderLogOmit<ExtArgs> | null
    /**
     * Choose, which related nodes to fetch as well
     */
    include?: AutosenderLogInclude<ExtArgs> | null
  }


  /**
   * Enums
   */

  export const TransactionIsolationLevel: {
    ReadUncommitted: 'ReadUncommitted',
    ReadCommitted: 'ReadCommitted',
    RepeatableRead: 'RepeatableRead',
    Serializable: 'Serializable'
  };

  export type TransactionIsolationLevel = (typeof TransactionIsolationLevel)[keyof typeof TransactionIsolationLevel]


  export const BusinessScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    jobId: 'jobId',
    name: 'name',
    slug: 'slug',
    phone: 'phone',
    address: 'address',
    city: 'city',
    state: 'state',
    zip: 'zip',
    country: 'country',
    website: 'website',
    email: 'email',
    rating: 'rating',
    reviewCount: 'reviewCount',
    category: 'category',
    location: 'location',
    source: 'source',
    sourceUrl: 'sourceUrl',
    images: 'images',
    createdAt: 'createdAt',
    fingerprint: 'fingerprint',
    status: 'status',
    leadStatus: 'leadStatus',
    leadValue: 'leadValue',
    priority: 'priority',
    leadConvertedAt: 'leadConvertedAt',
    sentimentScore: 'sentimentScore',
    positiveReviews: 'positiveReviews',
    negativeReviews: 'negativeReviews',
    websiteStatus: 'websiteStatus',
    language: 'language',
    techStack: 'techStack',
    hasSSL: 'hasSSL',
    hasTitle: 'hasTitle',
    hasMeta: 'hasMeta',
    h1Count: 'h1Count',
    seoScore: 'seoScore',
    loadTime: 'loadTime',
    businessScore: 'businessScore',
    opportunity: 'opportunity',
    message: 'message',
    isHotLead: 'isHotLead',
    leadReason: 'leadReason',
    lastAnalyzedAt: 'lastAnalyzedAt',
    websiteScreenshot: 'websiteScreenshot',
    screenshotDesktop: 'screenshotDesktop',
    screenshotTablet: 'screenshotTablet',
    screenshotMobile: 'screenshotMobile',
    businessType: 'businessType',
    demoUrl: 'demoUrl',
    messageSent: 'messageSent',
    lastMessageAt: 'lastMessageAt'
  };

  export type BusinessScalarFieldEnum = (typeof BusinessScalarFieldEnum)[keyof typeof BusinessScalarFieldEnum]


  export const BusinessReviewScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    businessId: 'businessId',
    reviewerName: 'reviewerName',
    reviewerImage: 'reviewerImage',
    rating: 'rating',
    reviewText: 'reviewText',
    reviewDate: 'reviewDate',
    profileLink: 'profileLink',
    source: 'source',
    images: 'images',
    createdAt: 'createdAt'
  };

  export type BusinessReviewScalarFieldEnum = (typeof BusinessReviewScalarFieldEnum)[keyof typeof BusinessReviewScalarFieldEnum]


  export const ScrapeJobScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    total: 'total',
    saved: 'saved',
    duplicates: 'duplicates',
    current: 'current',
    status: 'status',
    error: 'error',
    updatedAt: 'updatedAt',
    createdAt: 'createdAt'
  };

  export type ScrapeJobScalarFieldEnum = (typeof ScrapeJobScalarFieldEnum)[keyof typeof ScrapeJobScalarFieldEnum]


  export const UserScalarFieldEnum: {
    id: 'id',
    email: 'email',
    password: 'password',
    role: 'role',
    createdAt: 'createdAt'
  };

  export type UserScalarFieldEnum = (typeof UserScalarFieldEnum)[keyof typeof UserScalarFieldEnum]


  export const TimelineScalarFieldEnum: {
    id: 'id',
    businessId: 'businessId',
    userId: 'userId',
    type: 'type',
    content: 'content',
    source: 'source',
    nextFollowUp: 'nextFollowUp',
    createdAt: 'createdAt'
  };

  export type TimelineScalarFieldEnum = (typeof TimelineScalarFieldEnum)[keyof typeof TimelineScalarFieldEnum]


  export const AutosenderConfigScalarFieldEnum: {
    id: 'id',
    userId: 'userId',
    channelId: 'channelId',
    apiToken: 'apiToken',
    messageTemplate: 'messageTemplate',
    businessType: 'businessType',
    demoUrl: 'demoUrl',
    isActive: 'isActive',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt'
  };

  export type AutosenderConfigScalarFieldEnum = (typeof AutosenderConfigScalarFieldEnum)[keyof typeof AutosenderConfigScalarFieldEnum]


  export const AutosenderLogScalarFieldEnum: {
    id: 'id',
    businessId: 'businessId',
    userId: 'userId',
    phone: 'phone',
    message: 'message',
    status: 'status',
    error: 'error',
    createdAt: 'createdAt'
  };

  export type AutosenderLogScalarFieldEnum = (typeof AutosenderLogScalarFieldEnum)[keyof typeof AutosenderLogScalarFieldEnum]


  export const SortOrder: {
    asc: 'asc',
    desc: 'desc'
  };

  export type SortOrder = (typeof SortOrder)[keyof typeof SortOrder]


  export const QueryMode: {
    default: 'default',
    insensitive: 'insensitive'
  };

  export type QueryMode = (typeof QueryMode)[keyof typeof QueryMode]


  export const NullsOrder: {
    first: 'first',
    last: 'last'
  };

  export type NullsOrder = (typeof NullsOrder)[keyof typeof NullsOrder]


  /**
   * Field references
   */


  /**
   * Reference to a field of type 'Int'
   */
  export type IntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int'>
    


  /**
   * Reference to a field of type 'Int[]'
   */
  export type ListIntFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Int[]'>
    


  /**
   * Reference to a field of type 'String'
   */
  export type StringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String'>
    


  /**
   * Reference to a field of type 'String[]'
   */
  export type ListStringFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'String[]'>
    


  /**
   * Reference to a field of type 'Float'
   */
  export type FloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float'>
    


  /**
   * Reference to a field of type 'Float[]'
   */
  export type ListFloatFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Float[]'>
    


  /**
   * Reference to a field of type 'DateTime'
   */
  export type DateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime'>
    


  /**
   * Reference to a field of type 'DateTime[]'
   */
  export type ListDateTimeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'DateTime[]'>
    


  /**
   * Reference to a field of type 'BusinessStatus'
   */
  export type EnumBusinessStatusFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'BusinessStatus'>
    


  /**
   * Reference to a field of type 'BusinessStatus[]'
   */
  export type ListEnumBusinessStatusFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'BusinessStatus[]'>
    


  /**
   * Reference to a field of type 'LeadStatus'
   */
  export type EnumLeadStatusFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'LeadStatus'>
    


  /**
   * Reference to a field of type 'LeadStatus[]'
   */
  export type ListEnumLeadStatusFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'LeadStatus[]'>
    


  /**
   * Reference to a field of type 'Boolean'
   */
  export type BooleanFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'Boolean'>
    


  /**
   * Reference to a field of type 'UserRole'
   */
  export type EnumUserRoleFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'UserRole'>
    


  /**
   * Reference to a field of type 'UserRole[]'
   */
  export type ListEnumUserRoleFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'UserRole[]'>
    


  /**
   * Reference to a field of type 'TimelineType'
   */
  export type EnumTimelineTypeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'TimelineType'>
    


  /**
   * Reference to a field of type 'TimelineType[]'
   */
  export type ListEnumTimelineTypeFieldRefInput<$PrismaModel> = FieldRefInputType<$PrismaModel, 'TimelineType[]'>
    
  /**
   * Deep Input Types
   */


  export type BusinessWhereInput = {
    AND?: BusinessWhereInput | BusinessWhereInput[]
    OR?: BusinessWhereInput[]
    NOT?: BusinessWhereInput | BusinessWhereInput[]
    id?: IntFilter<"Business"> | number
    userId?: IntFilter<"Business"> | number
    jobId?: StringNullableFilter<"Business"> | string | null
    name?: StringFilter<"Business"> | string
    slug?: StringNullableFilter<"Business"> | string | null
    phone?: StringNullableFilter<"Business"> | string | null
    address?: StringNullableFilter<"Business"> | string | null
    city?: StringNullableFilter<"Business"> | string | null
    state?: StringNullableFilter<"Business"> | string | null
    zip?: StringNullableFilter<"Business"> | string | null
    country?: StringNullableFilter<"Business"> | string | null
    website?: StringNullableFilter<"Business"> | string | null
    email?: StringNullableFilter<"Business"> | string | null
    rating?: FloatNullableFilter<"Business"> | number | null
    reviewCount?: IntNullableFilter<"Business"> | number | null
    category?: StringNullableFilter<"Business"> | string | null
    location?: StringNullableFilter<"Business"> | string | null
    source?: StringNullableFilter<"Business"> | string | null
    sourceUrl?: StringNullableFilter<"Business"> | string | null
    images?: StringNullableListFilter<"Business">
    createdAt?: DateTimeFilter<"Business"> | Date | string
    fingerprint?: StringFilter<"Business"> | string
    status?: EnumBusinessStatusFilter<"Business"> | $Enums.BusinessStatus
    leadStatus?: EnumLeadStatusNullableFilter<"Business"> | $Enums.LeadStatus | null
    leadValue?: FloatNullableFilter<"Business"> | number | null
    priority?: StringNullableFilter<"Business"> | string | null
    leadConvertedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    sentimentScore?: FloatNullableFilter<"Business"> | number | null
    positiveReviews?: IntNullableFilter<"Business"> | number | null
    negativeReviews?: IntNullableFilter<"Business"> | number | null
    websiteStatus?: StringNullableFilter<"Business"> | string | null
    language?: StringNullableFilter<"Business"> | string | null
    techStack?: StringNullableFilter<"Business"> | string | null
    hasSSL?: BoolNullableFilter<"Business"> | boolean | null
    hasTitle?: BoolNullableFilter<"Business"> | boolean | null
    hasMeta?: BoolNullableFilter<"Business"> | boolean | null
    h1Count?: IntNullableFilter<"Business"> | number | null
    seoScore?: IntNullableFilter<"Business"> | number | null
    loadTime?: FloatNullableFilter<"Business"> | number | null
    businessScore?: IntNullableFilter<"Business"> | number | null
    opportunity?: StringNullableFilter<"Business"> | string | null
    message?: StringNullableFilter<"Business"> | string | null
    isHotLead?: BoolNullableFilter<"Business"> | boolean | null
    leadReason?: StringNullableFilter<"Business"> | string | null
    lastAnalyzedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    websiteScreenshot?: StringNullableFilter<"Business"> | string | null
    screenshotDesktop?: StringNullableFilter<"Business"> | string | null
    screenshotTablet?: StringNullableFilter<"Business"> | string | null
    screenshotMobile?: StringNullableFilter<"Business"> | string | null
    businessType?: StringNullableFilter<"Business"> | string | null
    demoUrl?: StringNullableFilter<"Business"> | string | null
    messageSent?: BoolFilter<"Business"> | boolean
    lastMessageAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    reviews?: BusinessReviewListRelationFilter
    timelines?: TimelineListRelationFilter
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
    autoLogs?: AutosenderLogListRelationFilter
  }

  export type BusinessOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrder
    jobId?: SortOrderInput | SortOrder
    name?: SortOrder
    slug?: SortOrderInput | SortOrder
    phone?: SortOrderInput | SortOrder
    address?: SortOrderInput | SortOrder
    city?: SortOrderInput | SortOrder
    state?: SortOrderInput | SortOrder
    zip?: SortOrderInput | SortOrder
    country?: SortOrderInput | SortOrder
    website?: SortOrderInput | SortOrder
    email?: SortOrderInput | SortOrder
    rating?: SortOrderInput | SortOrder
    reviewCount?: SortOrderInput | SortOrder
    category?: SortOrderInput | SortOrder
    location?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    sourceUrl?: SortOrderInput | SortOrder
    images?: SortOrder
    createdAt?: SortOrder
    fingerprint?: SortOrder
    status?: SortOrder
    leadStatus?: SortOrderInput | SortOrder
    leadValue?: SortOrderInput | SortOrder
    priority?: SortOrderInput | SortOrder
    leadConvertedAt?: SortOrderInput | SortOrder
    sentimentScore?: SortOrderInput | SortOrder
    positiveReviews?: SortOrderInput | SortOrder
    negativeReviews?: SortOrderInput | SortOrder
    websiteStatus?: SortOrderInput | SortOrder
    language?: SortOrderInput | SortOrder
    techStack?: SortOrderInput | SortOrder
    hasSSL?: SortOrderInput | SortOrder
    hasTitle?: SortOrderInput | SortOrder
    hasMeta?: SortOrderInput | SortOrder
    h1Count?: SortOrderInput | SortOrder
    seoScore?: SortOrderInput | SortOrder
    loadTime?: SortOrderInput | SortOrder
    businessScore?: SortOrderInput | SortOrder
    opportunity?: SortOrderInput | SortOrder
    message?: SortOrderInput | SortOrder
    isHotLead?: SortOrderInput | SortOrder
    leadReason?: SortOrderInput | SortOrder
    lastAnalyzedAt?: SortOrderInput | SortOrder
    websiteScreenshot?: SortOrderInput | SortOrder
    screenshotDesktop?: SortOrderInput | SortOrder
    screenshotTablet?: SortOrderInput | SortOrder
    screenshotMobile?: SortOrderInput | SortOrder
    businessType?: SortOrderInput | SortOrder
    demoUrl?: SortOrderInput | SortOrder
    messageSent?: SortOrder
    lastMessageAt?: SortOrderInput | SortOrder
    reviews?: BusinessReviewOrderByRelationAggregateInput
    timelines?: TimelineOrderByRelationAggregateInput
    user?: UserOrderByWithRelationInput
    autoLogs?: AutosenderLogOrderByRelationAggregateInput
  }

  export type BusinessWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    userId_slug?: BusinessUserIdSlugCompoundUniqueInput
    userId_sourceUrl?: BusinessUserIdSourceUrlCompoundUniqueInput
    userId_fingerprint?: BusinessUserIdFingerprintCompoundUniqueInput
    AND?: BusinessWhereInput | BusinessWhereInput[]
    OR?: BusinessWhereInput[]
    NOT?: BusinessWhereInput | BusinessWhereInput[]
    userId?: IntFilter<"Business"> | number
    jobId?: StringNullableFilter<"Business"> | string | null
    name?: StringFilter<"Business"> | string
    slug?: StringNullableFilter<"Business"> | string | null
    phone?: StringNullableFilter<"Business"> | string | null
    address?: StringNullableFilter<"Business"> | string | null
    city?: StringNullableFilter<"Business"> | string | null
    state?: StringNullableFilter<"Business"> | string | null
    zip?: StringNullableFilter<"Business"> | string | null
    country?: StringNullableFilter<"Business"> | string | null
    website?: StringNullableFilter<"Business"> | string | null
    email?: StringNullableFilter<"Business"> | string | null
    rating?: FloatNullableFilter<"Business"> | number | null
    reviewCount?: IntNullableFilter<"Business"> | number | null
    category?: StringNullableFilter<"Business"> | string | null
    location?: StringNullableFilter<"Business"> | string | null
    source?: StringNullableFilter<"Business"> | string | null
    sourceUrl?: StringNullableFilter<"Business"> | string | null
    images?: StringNullableListFilter<"Business">
    createdAt?: DateTimeFilter<"Business"> | Date | string
    fingerprint?: StringFilter<"Business"> | string
    status?: EnumBusinessStatusFilter<"Business"> | $Enums.BusinessStatus
    leadStatus?: EnumLeadStatusNullableFilter<"Business"> | $Enums.LeadStatus | null
    leadValue?: FloatNullableFilter<"Business"> | number | null
    priority?: StringNullableFilter<"Business"> | string | null
    leadConvertedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    sentimentScore?: FloatNullableFilter<"Business"> | number | null
    positiveReviews?: IntNullableFilter<"Business"> | number | null
    negativeReviews?: IntNullableFilter<"Business"> | number | null
    websiteStatus?: StringNullableFilter<"Business"> | string | null
    language?: StringNullableFilter<"Business"> | string | null
    techStack?: StringNullableFilter<"Business"> | string | null
    hasSSL?: BoolNullableFilter<"Business"> | boolean | null
    hasTitle?: BoolNullableFilter<"Business"> | boolean | null
    hasMeta?: BoolNullableFilter<"Business"> | boolean | null
    h1Count?: IntNullableFilter<"Business"> | number | null
    seoScore?: IntNullableFilter<"Business"> | number | null
    loadTime?: FloatNullableFilter<"Business"> | number | null
    businessScore?: IntNullableFilter<"Business"> | number | null
    opportunity?: StringNullableFilter<"Business"> | string | null
    message?: StringNullableFilter<"Business"> | string | null
    isHotLead?: BoolNullableFilter<"Business"> | boolean | null
    leadReason?: StringNullableFilter<"Business"> | string | null
    lastAnalyzedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    websiteScreenshot?: StringNullableFilter<"Business"> | string | null
    screenshotDesktop?: StringNullableFilter<"Business"> | string | null
    screenshotTablet?: StringNullableFilter<"Business"> | string | null
    screenshotMobile?: StringNullableFilter<"Business"> | string | null
    businessType?: StringNullableFilter<"Business"> | string | null
    demoUrl?: StringNullableFilter<"Business"> | string | null
    messageSent?: BoolFilter<"Business"> | boolean
    lastMessageAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    reviews?: BusinessReviewListRelationFilter
    timelines?: TimelineListRelationFilter
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
    autoLogs?: AutosenderLogListRelationFilter
  }, "id" | "userId_slug" | "userId_sourceUrl" | "userId_fingerprint">

  export type BusinessOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrder
    jobId?: SortOrderInput | SortOrder
    name?: SortOrder
    slug?: SortOrderInput | SortOrder
    phone?: SortOrderInput | SortOrder
    address?: SortOrderInput | SortOrder
    city?: SortOrderInput | SortOrder
    state?: SortOrderInput | SortOrder
    zip?: SortOrderInput | SortOrder
    country?: SortOrderInput | SortOrder
    website?: SortOrderInput | SortOrder
    email?: SortOrderInput | SortOrder
    rating?: SortOrderInput | SortOrder
    reviewCount?: SortOrderInput | SortOrder
    category?: SortOrderInput | SortOrder
    location?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    sourceUrl?: SortOrderInput | SortOrder
    images?: SortOrder
    createdAt?: SortOrder
    fingerprint?: SortOrder
    status?: SortOrder
    leadStatus?: SortOrderInput | SortOrder
    leadValue?: SortOrderInput | SortOrder
    priority?: SortOrderInput | SortOrder
    leadConvertedAt?: SortOrderInput | SortOrder
    sentimentScore?: SortOrderInput | SortOrder
    positiveReviews?: SortOrderInput | SortOrder
    negativeReviews?: SortOrderInput | SortOrder
    websiteStatus?: SortOrderInput | SortOrder
    language?: SortOrderInput | SortOrder
    techStack?: SortOrderInput | SortOrder
    hasSSL?: SortOrderInput | SortOrder
    hasTitle?: SortOrderInput | SortOrder
    hasMeta?: SortOrderInput | SortOrder
    h1Count?: SortOrderInput | SortOrder
    seoScore?: SortOrderInput | SortOrder
    loadTime?: SortOrderInput | SortOrder
    businessScore?: SortOrderInput | SortOrder
    opportunity?: SortOrderInput | SortOrder
    message?: SortOrderInput | SortOrder
    isHotLead?: SortOrderInput | SortOrder
    leadReason?: SortOrderInput | SortOrder
    lastAnalyzedAt?: SortOrderInput | SortOrder
    websiteScreenshot?: SortOrderInput | SortOrder
    screenshotDesktop?: SortOrderInput | SortOrder
    screenshotTablet?: SortOrderInput | SortOrder
    screenshotMobile?: SortOrderInput | SortOrder
    businessType?: SortOrderInput | SortOrder
    demoUrl?: SortOrderInput | SortOrder
    messageSent?: SortOrder
    lastMessageAt?: SortOrderInput | SortOrder
    _count?: BusinessCountOrderByAggregateInput
    _avg?: BusinessAvgOrderByAggregateInput
    _max?: BusinessMaxOrderByAggregateInput
    _min?: BusinessMinOrderByAggregateInput
    _sum?: BusinessSumOrderByAggregateInput
  }

  export type BusinessScalarWhereWithAggregatesInput = {
    AND?: BusinessScalarWhereWithAggregatesInput | BusinessScalarWhereWithAggregatesInput[]
    OR?: BusinessScalarWhereWithAggregatesInput[]
    NOT?: BusinessScalarWhereWithAggregatesInput | BusinessScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"Business"> | number
    userId?: IntWithAggregatesFilter<"Business"> | number
    jobId?: StringNullableWithAggregatesFilter<"Business"> | string | null
    name?: StringWithAggregatesFilter<"Business"> | string
    slug?: StringNullableWithAggregatesFilter<"Business"> | string | null
    phone?: StringNullableWithAggregatesFilter<"Business"> | string | null
    address?: StringNullableWithAggregatesFilter<"Business"> | string | null
    city?: StringNullableWithAggregatesFilter<"Business"> | string | null
    state?: StringNullableWithAggregatesFilter<"Business"> | string | null
    zip?: StringNullableWithAggregatesFilter<"Business"> | string | null
    country?: StringNullableWithAggregatesFilter<"Business"> | string | null
    website?: StringNullableWithAggregatesFilter<"Business"> | string | null
    email?: StringNullableWithAggregatesFilter<"Business"> | string | null
    rating?: FloatNullableWithAggregatesFilter<"Business"> | number | null
    reviewCount?: IntNullableWithAggregatesFilter<"Business"> | number | null
    category?: StringNullableWithAggregatesFilter<"Business"> | string | null
    location?: StringNullableWithAggregatesFilter<"Business"> | string | null
    source?: StringNullableWithAggregatesFilter<"Business"> | string | null
    sourceUrl?: StringNullableWithAggregatesFilter<"Business"> | string | null
    images?: StringNullableListFilter<"Business">
    createdAt?: DateTimeWithAggregatesFilter<"Business"> | Date | string
    fingerprint?: StringWithAggregatesFilter<"Business"> | string
    status?: EnumBusinessStatusWithAggregatesFilter<"Business"> | $Enums.BusinessStatus
    leadStatus?: EnumLeadStatusNullableWithAggregatesFilter<"Business"> | $Enums.LeadStatus | null
    leadValue?: FloatNullableWithAggregatesFilter<"Business"> | number | null
    priority?: StringNullableWithAggregatesFilter<"Business"> | string | null
    leadConvertedAt?: DateTimeNullableWithAggregatesFilter<"Business"> | Date | string | null
    sentimentScore?: FloatNullableWithAggregatesFilter<"Business"> | number | null
    positiveReviews?: IntNullableWithAggregatesFilter<"Business"> | number | null
    negativeReviews?: IntNullableWithAggregatesFilter<"Business"> | number | null
    websiteStatus?: StringNullableWithAggregatesFilter<"Business"> | string | null
    language?: StringNullableWithAggregatesFilter<"Business"> | string | null
    techStack?: StringNullableWithAggregatesFilter<"Business"> | string | null
    hasSSL?: BoolNullableWithAggregatesFilter<"Business"> | boolean | null
    hasTitle?: BoolNullableWithAggregatesFilter<"Business"> | boolean | null
    hasMeta?: BoolNullableWithAggregatesFilter<"Business"> | boolean | null
    h1Count?: IntNullableWithAggregatesFilter<"Business"> | number | null
    seoScore?: IntNullableWithAggregatesFilter<"Business"> | number | null
    loadTime?: FloatNullableWithAggregatesFilter<"Business"> | number | null
    businessScore?: IntNullableWithAggregatesFilter<"Business"> | number | null
    opportunity?: StringNullableWithAggregatesFilter<"Business"> | string | null
    message?: StringNullableWithAggregatesFilter<"Business"> | string | null
    isHotLead?: BoolNullableWithAggregatesFilter<"Business"> | boolean | null
    leadReason?: StringNullableWithAggregatesFilter<"Business"> | string | null
    lastAnalyzedAt?: DateTimeNullableWithAggregatesFilter<"Business"> | Date | string | null
    websiteScreenshot?: StringNullableWithAggregatesFilter<"Business"> | string | null
    screenshotDesktop?: StringNullableWithAggregatesFilter<"Business"> | string | null
    screenshotTablet?: StringNullableWithAggregatesFilter<"Business"> | string | null
    screenshotMobile?: StringNullableWithAggregatesFilter<"Business"> | string | null
    businessType?: StringNullableWithAggregatesFilter<"Business"> | string | null
    demoUrl?: StringNullableWithAggregatesFilter<"Business"> | string | null
    messageSent?: BoolWithAggregatesFilter<"Business"> | boolean
    lastMessageAt?: DateTimeNullableWithAggregatesFilter<"Business"> | Date | string | null
  }

  export type BusinessReviewWhereInput = {
    AND?: BusinessReviewWhereInput | BusinessReviewWhereInput[]
    OR?: BusinessReviewWhereInput[]
    NOT?: BusinessReviewWhereInput | BusinessReviewWhereInput[]
    id?: IntFilter<"BusinessReview"> | number
    userId?: IntNullableFilter<"BusinessReview"> | number | null
    businessId?: IntFilter<"BusinessReview"> | number
    reviewerName?: StringNullableFilter<"BusinessReview"> | string | null
    reviewerImage?: StringNullableFilter<"BusinessReview"> | string | null
    rating?: FloatNullableFilter<"BusinessReview"> | number | null
    reviewText?: StringNullableFilter<"BusinessReview"> | string | null
    reviewDate?: StringNullableFilter<"BusinessReview"> | string | null
    profileLink?: StringNullableFilter<"BusinessReview"> | string | null
    source?: StringNullableFilter<"BusinessReview"> | string | null
    images?: StringNullableListFilter<"BusinessReview">
    createdAt?: DateTimeFilter<"BusinessReview"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserNullableScalarRelationFilter, UserWhereInput> | null
  }

  export type BusinessReviewOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrderInput | SortOrder
    businessId?: SortOrder
    reviewerName?: SortOrderInput | SortOrder
    reviewerImage?: SortOrderInput | SortOrder
    rating?: SortOrderInput | SortOrder
    reviewText?: SortOrderInput | SortOrder
    reviewDate?: SortOrderInput | SortOrder
    profileLink?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    images?: SortOrder
    createdAt?: SortOrder
    business?: BusinessOrderByWithRelationInput
    user?: UserOrderByWithRelationInput
  }

  export type BusinessReviewWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    AND?: BusinessReviewWhereInput | BusinessReviewWhereInput[]
    OR?: BusinessReviewWhereInput[]
    NOT?: BusinessReviewWhereInput | BusinessReviewWhereInput[]
    userId?: IntNullableFilter<"BusinessReview"> | number | null
    businessId?: IntFilter<"BusinessReview"> | number
    reviewerName?: StringNullableFilter<"BusinessReview"> | string | null
    reviewerImage?: StringNullableFilter<"BusinessReview"> | string | null
    rating?: FloatNullableFilter<"BusinessReview"> | number | null
    reviewText?: StringNullableFilter<"BusinessReview"> | string | null
    reviewDate?: StringNullableFilter<"BusinessReview"> | string | null
    profileLink?: StringNullableFilter<"BusinessReview"> | string | null
    source?: StringNullableFilter<"BusinessReview"> | string | null
    images?: StringNullableListFilter<"BusinessReview">
    createdAt?: DateTimeFilter<"BusinessReview"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserNullableScalarRelationFilter, UserWhereInput> | null
  }, "id">

  export type BusinessReviewOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrderInput | SortOrder
    businessId?: SortOrder
    reviewerName?: SortOrderInput | SortOrder
    reviewerImage?: SortOrderInput | SortOrder
    rating?: SortOrderInput | SortOrder
    reviewText?: SortOrderInput | SortOrder
    reviewDate?: SortOrderInput | SortOrder
    profileLink?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    images?: SortOrder
    createdAt?: SortOrder
    _count?: BusinessReviewCountOrderByAggregateInput
    _avg?: BusinessReviewAvgOrderByAggregateInput
    _max?: BusinessReviewMaxOrderByAggregateInput
    _min?: BusinessReviewMinOrderByAggregateInput
    _sum?: BusinessReviewSumOrderByAggregateInput
  }

  export type BusinessReviewScalarWhereWithAggregatesInput = {
    AND?: BusinessReviewScalarWhereWithAggregatesInput | BusinessReviewScalarWhereWithAggregatesInput[]
    OR?: BusinessReviewScalarWhereWithAggregatesInput[]
    NOT?: BusinessReviewScalarWhereWithAggregatesInput | BusinessReviewScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"BusinessReview"> | number
    userId?: IntNullableWithAggregatesFilter<"BusinessReview"> | number | null
    businessId?: IntWithAggregatesFilter<"BusinessReview"> | number
    reviewerName?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    reviewerImage?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    rating?: FloatNullableWithAggregatesFilter<"BusinessReview"> | number | null
    reviewText?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    reviewDate?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    profileLink?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    source?: StringNullableWithAggregatesFilter<"BusinessReview"> | string | null
    images?: StringNullableListFilter<"BusinessReview">
    createdAt?: DateTimeWithAggregatesFilter<"BusinessReview"> | Date | string
  }

  export type ScrapeJobWhereInput = {
    AND?: ScrapeJobWhereInput | ScrapeJobWhereInput[]
    OR?: ScrapeJobWhereInput[]
    NOT?: ScrapeJobWhereInput | ScrapeJobWhereInput[]
    id?: StringFilter<"ScrapeJob"> | string
    userId?: IntFilter<"ScrapeJob"> | number
    total?: IntFilter<"ScrapeJob"> | number
    saved?: IntFilter<"ScrapeJob"> | number
    duplicates?: IntFilter<"ScrapeJob"> | number
    current?: StringNullableFilter<"ScrapeJob"> | string | null
    status?: StringFilter<"ScrapeJob"> | string
    error?: StringNullableFilter<"ScrapeJob"> | string | null
    updatedAt?: DateTimeFilter<"ScrapeJob"> | Date | string
    createdAt?: DateTimeFilter<"ScrapeJob"> | Date | string
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }

  export type ScrapeJobOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
    current?: SortOrderInput | SortOrder
    status?: SortOrder
    error?: SortOrderInput | SortOrder
    updatedAt?: SortOrder
    createdAt?: SortOrder
    user?: UserOrderByWithRelationInput
  }

  export type ScrapeJobWhereUniqueInput = Prisma.AtLeast<{
    id?: string
    AND?: ScrapeJobWhereInput | ScrapeJobWhereInput[]
    OR?: ScrapeJobWhereInput[]
    NOT?: ScrapeJobWhereInput | ScrapeJobWhereInput[]
    userId?: IntFilter<"ScrapeJob"> | number
    total?: IntFilter<"ScrapeJob"> | number
    saved?: IntFilter<"ScrapeJob"> | number
    duplicates?: IntFilter<"ScrapeJob"> | number
    current?: StringNullableFilter<"ScrapeJob"> | string | null
    status?: StringFilter<"ScrapeJob"> | string
    error?: StringNullableFilter<"ScrapeJob"> | string | null
    updatedAt?: DateTimeFilter<"ScrapeJob"> | Date | string
    createdAt?: DateTimeFilter<"ScrapeJob"> | Date | string
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }, "id">

  export type ScrapeJobOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
    current?: SortOrderInput | SortOrder
    status?: SortOrder
    error?: SortOrderInput | SortOrder
    updatedAt?: SortOrder
    createdAt?: SortOrder
    _count?: ScrapeJobCountOrderByAggregateInput
    _avg?: ScrapeJobAvgOrderByAggregateInput
    _max?: ScrapeJobMaxOrderByAggregateInput
    _min?: ScrapeJobMinOrderByAggregateInput
    _sum?: ScrapeJobSumOrderByAggregateInput
  }

  export type ScrapeJobScalarWhereWithAggregatesInput = {
    AND?: ScrapeJobScalarWhereWithAggregatesInput | ScrapeJobScalarWhereWithAggregatesInput[]
    OR?: ScrapeJobScalarWhereWithAggregatesInput[]
    NOT?: ScrapeJobScalarWhereWithAggregatesInput | ScrapeJobScalarWhereWithAggregatesInput[]
    id?: StringWithAggregatesFilter<"ScrapeJob"> | string
    userId?: IntWithAggregatesFilter<"ScrapeJob"> | number
    total?: IntWithAggregatesFilter<"ScrapeJob"> | number
    saved?: IntWithAggregatesFilter<"ScrapeJob"> | number
    duplicates?: IntWithAggregatesFilter<"ScrapeJob"> | number
    current?: StringNullableWithAggregatesFilter<"ScrapeJob"> | string | null
    status?: StringWithAggregatesFilter<"ScrapeJob"> | string
    error?: StringNullableWithAggregatesFilter<"ScrapeJob"> | string | null
    updatedAt?: DateTimeWithAggregatesFilter<"ScrapeJob"> | Date | string
    createdAt?: DateTimeWithAggregatesFilter<"ScrapeJob"> | Date | string
  }

  export type UserWhereInput = {
    AND?: UserWhereInput | UserWhereInput[]
    OR?: UserWhereInput[]
    NOT?: UserWhereInput | UserWhereInput[]
    id?: IntFilter<"User"> | number
    email?: StringFilter<"User"> | string
    password?: StringFilter<"User"> | string
    role?: EnumUserRoleFilter<"User"> | $Enums.UserRole
    createdAt?: DateTimeFilter<"User"> | Date | string
    businesses?: BusinessListRelationFilter
    jobs?: ScrapeJobListRelationFilter
    reviews?: BusinessReviewListRelationFilter
    timelines?: TimelineListRelationFilter
    autoLogs?: AutosenderLogListRelationFilter
    autosenderConfig?: XOR<AutosenderConfigNullableScalarRelationFilter, AutosenderConfigWhereInput> | null
  }

  export type UserOrderByWithRelationInput = {
    id?: SortOrder
    email?: SortOrder
    password?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
    businesses?: BusinessOrderByRelationAggregateInput
    jobs?: ScrapeJobOrderByRelationAggregateInput
    reviews?: BusinessReviewOrderByRelationAggregateInput
    timelines?: TimelineOrderByRelationAggregateInput
    autoLogs?: AutosenderLogOrderByRelationAggregateInput
    autosenderConfig?: AutosenderConfigOrderByWithRelationInput
  }

  export type UserWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    email?: string
    AND?: UserWhereInput | UserWhereInput[]
    OR?: UserWhereInput[]
    NOT?: UserWhereInput | UserWhereInput[]
    password?: StringFilter<"User"> | string
    role?: EnumUserRoleFilter<"User"> | $Enums.UserRole
    createdAt?: DateTimeFilter<"User"> | Date | string
    businesses?: BusinessListRelationFilter
    jobs?: ScrapeJobListRelationFilter
    reviews?: BusinessReviewListRelationFilter
    timelines?: TimelineListRelationFilter
    autoLogs?: AutosenderLogListRelationFilter
    autosenderConfig?: XOR<AutosenderConfigNullableScalarRelationFilter, AutosenderConfigWhereInput> | null
  }, "id" | "email">

  export type UserOrderByWithAggregationInput = {
    id?: SortOrder
    email?: SortOrder
    password?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
    _count?: UserCountOrderByAggregateInput
    _avg?: UserAvgOrderByAggregateInput
    _max?: UserMaxOrderByAggregateInput
    _min?: UserMinOrderByAggregateInput
    _sum?: UserSumOrderByAggregateInput
  }

  export type UserScalarWhereWithAggregatesInput = {
    AND?: UserScalarWhereWithAggregatesInput | UserScalarWhereWithAggregatesInput[]
    OR?: UserScalarWhereWithAggregatesInput[]
    NOT?: UserScalarWhereWithAggregatesInput | UserScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"User"> | number
    email?: StringWithAggregatesFilter<"User"> | string
    password?: StringWithAggregatesFilter<"User"> | string
    role?: EnumUserRoleWithAggregatesFilter<"User"> | $Enums.UserRole
    createdAt?: DateTimeWithAggregatesFilter<"User"> | Date | string
  }

  export type TimelineWhereInput = {
    AND?: TimelineWhereInput | TimelineWhereInput[]
    OR?: TimelineWhereInput[]
    NOT?: TimelineWhereInput | TimelineWhereInput[]
    id?: IntFilter<"Timeline"> | number
    businessId?: IntFilter<"Timeline"> | number
    userId?: IntFilter<"Timeline"> | number
    type?: EnumTimelineTypeFilter<"Timeline"> | $Enums.TimelineType
    content?: StringNullableFilter<"Timeline"> | string | null
    source?: StringNullableFilter<"Timeline"> | string | null
    nextFollowUp?: DateTimeNullableFilter<"Timeline"> | Date | string | null
    createdAt?: DateTimeFilter<"Timeline"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }

  export type TimelineOrderByWithRelationInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    type?: SortOrder
    content?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    nextFollowUp?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    business?: BusinessOrderByWithRelationInput
    user?: UserOrderByWithRelationInput
  }

  export type TimelineWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    AND?: TimelineWhereInput | TimelineWhereInput[]
    OR?: TimelineWhereInput[]
    NOT?: TimelineWhereInput | TimelineWhereInput[]
    businessId?: IntFilter<"Timeline"> | number
    userId?: IntFilter<"Timeline"> | number
    type?: EnumTimelineTypeFilter<"Timeline"> | $Enums.TimelineType
    content?: StringNullableFilter<"Timeline"> | string | null
    source?: StringNullableFilter<"Timeline"> | string | null
    nextFollowUp?: DateTimeNullableFilter<"Timeline"> | Date | string | null
    createdAt?: DateTimeFilter<"Timeline"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }, "id">

  export type TimelineOrderByWithAggregationInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    type?: SortOrder
    content?: SortOrderInput | SortOrder
    source?: SortOrderInput | SortOrder
    nextFollowUp?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: TimelineCountOrderByAggregateInput
    _avg?: TimelineAvgOrderByAggregateInput
    _max?: TimelineMaxOrderByAggregateInput
    _min?: TimelineMinOrderByAggregateInput
    _sum?: TimelineSumOrderByAggregateInput
  }

  export type TimelineScalarWhereWithAggregatesInput = {
    AND?: TimelineScalarWhereWithAggregatesInput | TimelineScalarWhereWithAggregatesInput[]
    OR?: TimelineScalarWhereWithAggregatesInput[]
    NOT?: TimelineScalarWhereWithAggregatesInput | TimelineScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"Timeline"> | number
    businessId?: IntWithAggregatesFilter<"Timeline"> | number
    userId?: IntWithAggregatesFilter<"Timeline"> | number
    type?: EnumTimelineTypeWithAggregatesFilter<"Timeline"> | $Enums.TimelineType
    content?: StringNullableWithAggregatesFilter<"Timeline"> | string | null
    source?: StringNullableWithAggregatesFilter<"Timeline"> | string | null
    nextFollowUp?: DateTimeNullableWithAggregatesFilter<"Timeline"> | Date | string | null
    createdAt?: DateTimeWithAggregatesFilter<"Timeline"> | Date | string
  }

  export type AutosenderConfigWhereInput = {
    AND?: AutosenderConfigWhereInput | AutosenderConfigWhereInput[]
    OR?: AutosenderConfigWhereInput[]
    NOT?: AutosenderConfigWhereInput | AutosenderConfigWhereInput[]
    id?: IntFilter<"AutosenderConfig"> | number
    userId?: IntFilter<"AutosenderConfig"> | number
    channelId?: StringFilter<"AutosenderConfig"> | string
    apiToken?: StringFilter<"AutosenderConfig"> | string
    messageTemplate?: StringNullableFilter<"AutosenderConfig"> | string | null
    businessType?: StringNullableFilter<"AutosenderConfig"> | string | null
    demoUrl?: StringNullableFilter<"AutosenderConfig"> | string | null
    isActive?: BoolFilter<"AutosenderConfig"> | boolean
    createdAt?: DateTimeFilter<"AutosenderConfig"> | Date | string
    updatedAt?: DateTimeFilter<"AutosenderConfig"> | Date | string
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }

  export type AutosenderConfigOrderByWithRelationInput = {
    id?: SortOrder
    userId?: SortOrder
    channelId?: SortOrder
    apiToken?: SortOrder
    messageTemplate?: SortOrderInput | SortOrder
    businessType?: SortOrderInput | SortOrder
    demoUrl?: SortOrderInput | SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    user?: UserOrderByWithRelationInput
  }

  export type AutosenderConfigWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    userId?: number
    AND?: AutosenderConfigWhereInput | AutosenderConfigWhereInput[]
    OR?: AutosenderConfigWhereInput[]
    NOT?: AutosenderConfigWhereInput | AutosenderConfigWhereInput[]
    channelId?: StringFilter<"AutosenderConfig"> | string
    apiToken?: StringFilter<"AutosenderConfig"> | string
    messageTemplate?: StringNullableFilter<"AutosenderConfig"> | string | null
    businessType?: StringNullableFilter<"AutosenderConfig"> | string | null
    demoUrl?: StringNullableFilter<"AutosenderConfig"> | string | null
    isActive?: BoolFilter<"AutosenderConfig"> | boolean
    createdAt?: DateTimeFilter<"AutosenderConfig"> | Date | string
    updatedAt?: DateTimeFilter<"AutosenderConfig"> | Date | string
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }, "id" | "userId">

  export type AutosenderConfigOrderByWithAggregationInput = {
    id?: SortOrder
    userId?: SortOrder
    channelId?: SortOrder
    apiToken?: SortOrder
    messageTemplate?: SortOrderInput | SortOrder
    businessType?: SortOrderInput | SortOrder
    demoUrl?: SortOrderInput | SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
    _count?: AutosenderConfigCountOrderByAggregateInput
    _avg?: AutosenderConfigAvgOrderByAggregateInput
    _max?: AutosenderConfigMaxOrderByAggregateInput
    _min?: AutosenderConfigMinOrderByAggregateInput
    _sum?: AutosenderConfigSumOrderByAggregateInput
  }

  export type AutosenderConfigScalarWhereWithAggregatesInput = {
    AND?: AutosenderConfigScalarWhereWithAggregatesInput | AutosenderConfigScalarWhereWithAggregatesInput[]
    OR?: AutosenderConfigScalarWhereWithAggregatesInput[]
    NOT?: AutosenderConfigScalarWhereWithAggregatesInput | AutosenderConfigScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"AutosenderConfig"> | number
    userId?: IntWithAggregatesFilter<"AutosenderConfig"> | number
    channelId?: StringWithAggregatesFilter<"AutosenderConfig"> | string
    apiToken?: StringWithAggregatesFilter<"AutosenderConfig"> | string
    messageTemplate?: StringNullableWithAggregatesFilter<"AutosenderConfig"> | string | null
    businessType?: StringNullableWithAggregatesFilter<"AutosenderConfig"> | string | null
    demoUrl?: StringNullableWithAggregatesFilter<"AutosenderConfig"> | string | null
    isActive?: BoolWithAggregatesFilter<"AutosenderConfig"> | boolean
    createdAt?: DateTimeWithAggregatesFilter<"AutosenderConfig"> | Date | string
    updatedAt?: DateTimeWithAggregatesFilter<"AutosenderConfig"> | Date | string
  }

  export type AutosenderLogWhereInput = {
    AND?: AutosenderLogWhereInput | AutosenderLogWhereInput[]
    OR?: AutosenderLogWhereInput[]
    NOT?: AutosenderLogWhereInput | AutosenderLogWhereInput[]
    id?: IntFilter<"AutosenderLog"> | number
    businessId?: IntFilter<"AutosenderLog"> | number
    userId?: IntFilter<"AutosenderLog"> | number
    phone?: StringFilter<"AutosenderLog"> | string
    message?: StringFilter<"AutosenderLog"> | string
    status?: StringFilter<"AutosenderLog"> | string
    error?: StringNullableFilter<"AutosenderLog"> | string | null
    createdAt?: DateTimeFilter<"AutosenderLog"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }

  export type AutosenderLogOrderByWithRelationInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    phone?: SortOrder
    message?: SortOrder
    status?: SortOrder
    error?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    business?: BusinessOrderByWithRelationInput
    user?: UserOrderByWithRelationInput
  }

  export type AutosenderLogWhereUniqueInput = Prisma.AtLeast<{
    id?: number
    AND?: AutosenderLogWhereInput | AutosenderLogWhereInput[]
    OR?: AutosenderLogWhereInput[]
    NOT?: AutosenderLogWhereInput | AutosenderLogWhereInput[]
    businessId?: IntFilter<"AutosenderLog"> | number
    userId?: IntFilter<"AutosenderLog"> | number
    phone?: StringFilter<"AutosenderLog"> | string
    message?: StringFilter<"AutosenderLog"> | string
    status?: StringFilter<"AutosenderLog"> | string
    error?: StringNullableFilter<"AutosenderLog"> | string | null
    createdAt?: DateTimeFilter<"AutosenderLog"> | Date | string
    business?: XOR<BusinessScalarRelationFilter, BusinessWhereInput>
    user?: XOR<UserScalarRelationFilter, UserWhereInput>
  }, "id">

  export type AutosenderLogOrderByWithAggregationInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    phone?: SortOrder
    message?: SortOrder
    status?: SortOrder
    error?: SortOrderInput | SortOrder
    createdAt?: SortOrder
    _count?: AutosenderLogCountOrderByAggregateInput
    _avg?: AutosenderLogAvgOrderByAggregateInput
    _max?: AutosenderLogMaxOrderByAggregateInput
    _min?: AutosenderLogMinOrderByAggregateInput
    _sum?: AutosenderLogSumOrderByAggregateInput
  }

  export type AutosenderLogScalarWhereWithAggregatesInput = {
    AND?: AutosenderLogScalarWhereWithAggregatesInput | AutosenderLogScalarWhereWithAggregatesInput[]
    OR?: AutosenderLogScalarWhereWithAggregatesInput[]
    NOT?: AutosenderLogScalarWhereWithAggregatesInput | AutosenderLogScalarWhereWithAggregatesInput[]
    id?: IntWithAggregatesFilter<"AutosenderLog"> | number
    businessId?: IntWithAggregatesFilter<"AutosenderLog"> | number
    userId?: IntWithAggregatesFilter<"AutosenderLog"> | number
    phone?: StringWithAggregatesFilter<"AutosenderLog"> | string
    message?: StringWithAggregatesFilter<"AutosenderLog"> | string
    status?: StringWithAggregatesFilter<"AutosenderLog"> | string
    error?: StringNullableWithAggregatesFilter<"AutosenderLog"> | string | null
    createdAt?: DateTimeWithAggregatesFilter<"AutosenderLog"> | Date | string
  }

  export type BusinessCreateInput = {
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewCreateNestedManyWithoutBusinessInput
    timelines?: TimelineCreateNestedManyWithoutBusinessInput
    user: UserCreateNestedOneWithoutBusinessesInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutBusinessInput
  }

  export type BusinessUncheckedCreateInput = {
    id?: number
    userId: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutBusinessInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutBusinessInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutBusinessInput
  }

  export type BusinessUpdateInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUpdateManyWithoutBusinessNestedInput
    user?: UserUpdateOneRequiredWithoutBusinessesNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUncheckedUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutBusinessNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessCreateManyInput = {
    id?: number
    userId: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
  }

  export type BusinessUpdateManyMutationInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type BusinessUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type BusinessReviewCreateInput = {
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutReviewsInput
    user?: UserCreateNestedOneWithoutReviewsInput
  }

  export type BusinessReviewUncheckedCreateInput = {
    id?: number
    userId?: number | null
    businessId: number
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type BusinessReviewUpdateInput = {
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutReviewsNestedInput
    user?: UserUpdateOneWithoutReviewsNestedInput
  }

  export type BusinessReviewUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: NullableIntFieldUpdateOperationsInput | number | null
    businessId?: IntFieldUpdateOperationsInput | number
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessReviewCreateManyInput = {
    id?: number
    userId?: number | null
    businessId: number
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type BusinessReviewUpdateManyMutationInput = {
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessReviewUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: NullableIntFieldUpdateOperationsInput | number | null
    businessId?: IntFieldUpdateOperationsInput | number
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScrapeJobCreateInput = {
    id: string
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
    user: UserCreateNestedOneWithoutJobsInput
  }

  export type ScrapeJobUncheckedCreateInput = {
    id: string
    userId: number
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
  }

  export type ScrapeJobUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    user?: UserUpdateOneRequiredWithoutJobsNestedInput
  }

  export type ScrapeJobUncheckedUpdateInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: IntFieldUpdateOperationsInput | number
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScrapeJobCreateManyInput = {
    id: string
    userId: number
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
  }

  export type ScrapeJobUpdateManyMutationInput = {
    id?: StringFieldUpdateOperationsInput | string
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScrapeJobUncheckedUpdateManyInput = {
    id?: StringFieldUpdateOperationsInput | string
    userId?: IntFieldUpdateOperationsInput | number
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserCreateInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserUpdateInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type UserCreateManyInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
  }

  export type UserUpdateManyMutationInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type UserUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineCreateInput = {
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutTimelinesInput
    user: UserCreateNestedOneWithoutTimelinesInput
  }

  export type TimelineUncheckedCreateInput = {
    id?: number
    businessId: number
    userId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type TimelineUpdateInput = {
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutTimelinesNestedInput
    user?: UserUpdateOneRequiredWithoutTimelinesNestedInput
  }

  export type TimelineUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineCreateManyInput = {
    id?: number
    businessId: number
    userId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type TimelineUpdateManyMutationInput = {
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderConfigCreateInput = {
    channelId?: string
    apiToken?: string
    messageTemplate?: string | null
    businessType?: string | null
    demoUrl?: string | null
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
    user: UserCreateNestedOneWithoutAutosenderConfigInput
  }

  export type AutosenderConfigUncheckedCreateInput = {
    id?: number
    userId: number
    channelId?: string
    apiToken?: string
    messageTemplate?: string | null
    businessType?: string | null
    demoUrl?: string | null
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AutosenderConfigUpdateInput = {
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    user?: UserUpdateOneRequiredWithoutAutosenderConfigNestedInput
  }

  export type AutosenderConfigUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderConfigCreateManyInput = {
    id?: number
    userId: number
    channelId?: string
    apiToken?: string
    messageTemplate?: string | null
    businessType?: string | null
    demoUrl?: string | null
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AutosenderConfigUpdateManyMutationInput = {
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderConfigUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogCreateInput = {
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutAutoLogsInput
    user: UserCreateNestedOneWithoutAutoLogsInput
  }

  export type AutosenderLogUncheckedCreateInput = {
    id?: number
    businessId: number
    userId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type AutosenderLogUpdateInput = {
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutAutoLogsNestedInput
    user?: UserUpdateOneRequiredWithoutAutoLogsNestedInput
  }

  export type AutosenderLogUncheckedUpdateInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogCreateManyInput = {
    id?: number
    businessId: number
    userId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type AutosenderLogUpdateManyMutationInput = {
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogUncheckedUpdateManyInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type IntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type StringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type StringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type FloatNullableFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableFilter<$PrismaModel> | number | null
  }

  export type IntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type StringNullableListFilter<$PrismaModel = never> = {
    equals?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    has?: string | StringFieldRefInput<$PrismaModel> | null
    hasEvery?: string[] | ListStringFieldRefInput<$PrismaModel>
    hasSome?: string[] | ListStringFieldRefInput<$PrismaModel>
    isEmpty?: boolean
  }

  export type DateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type EnumBusinessStatusFilter<$PrismaModel = never> = {
    equals?: $Enums.BusinessStatus | EnumBusinessStatusFieldRefInput<$PrismaModel>
    in?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    notIn?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    not?: NestedEnumBusinessStatusFilter<$PrismaModel> | $Enums.BusinessStatus
  }

  export type EnumLeadStatusNullableFilter<$PrismaModel = never> = {
    equals?: $Enums.LeadStatus | EnumLeadStatusFieldRefInput<$PrismaModel> | null
    in?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    notIn?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    not?: NestedEnumLeadStatusNullableFilter<$PrismaModel> | $Enums.LeadStatus | null
  }

  export type DateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type BoolNullableFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel> | null
    not?: NestedBoolNullableFilter<$PrismaModel> | boolean | null
  }

  export type BoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type BusinessReviewListRelationFilter = {
    every?: BusinessReviewWhereInput
    some?: BusinessReviewWhereInput
    none?: BusinessReviewWhereInput
  }

  export type TimelineListRelationFilter = {
    every?: TimelineWhereInput
    some?: TimelineWhereInput
    none?: TimelineWhereInput
  }

  export type UserScalarRelationFilter = {
    is?: UserWhereInput
    isNot?: UserWhereInput
  }

  export type AutosenderLogListRelationFilter = {
    every?: AutosenderLogWhereInput
    some?: AutosenderLogWhereInput
    none?: AutosenderLogWhereInput
  }

  export type SortOrderInput = {
    sort: SortOrder
    nulls?: NullsOrder
  }

  export type BusinessReviewOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type TimelineOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type AutosenderLogOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type BusinessUserIdSlugCompoundUniqueInput = {
    userId: number
    slug: string
  }

  export type BusinessUserIdSourceUrlCompoundUniqueInput = {
    userId: number
    sourceUrl: string
  }

  export type BusinessUserIdFingerprintCompoundUniqueInput = {
    userId: number
    fingerprint: string
  }

  export type BusinessCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    jobId?: SortOrder
    name?: SortOrder
    slug?: SortOrder
    phone?: SortOrder
    address?: SortOrder
    city?: SortOrder
    state?: SortOrder
    zip?: SortOrder
    country?: SortOrder
    website?: SortOrder
    email?: SortOrder
    rating?: SortOrder
    reviewCount?: SortOrder
    category?: SortOrder
    location?: SortOrder
    source?: SortOrder
    sourceUrl?: SortOrder
    images?: SortOrder
    createdAt?: SortOrder
    fingerprint?: SortOrder
    status?: SortOrder
    leadStatus?: SortOrder
    leadValue?: SortOrder
    priority?: SortOrder
    leadConvertedAt?: SortOrder
    sentimentScore?: SortOrder
    positiveReviews?: SortOrder
    negativeReviews?: SortOrder
    websiteStatus?: SortOrder
    language?: SortOrder
    techStack?: SortOrder
    hasSSL?: SortOrder
    hasTitle?: SortOrder
    hasMeta?: SortOrder
    h1Count?: SortOrder
    seoScore?: SortOrder
    loadTime?: SortOrder
    businessScore?: SortOrder
    opportunity?: SortOrder
    message?: SortOrder
    isHotLead?: SortOrder
    leadReason?: SortOrder
    lastAnalyzedAt?: SortOrder
    websiteScreenshot?: SortOrder
    screenshotDesktop?: SortOrder
    screenshotTablet?: SortOrder
    screenshotMobile?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    messageSent?: SortOrder
    lastMessageAt?: SortOrder
  }

  export type BusinessAvgOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    rating?: SortOrder
    reviewCount?: SortOrder
    leadValue?: SortOrder
    sentimentScore?: SortOrder
    positiveReviews?: SortOrder
    negativeReviews?: SortOrder
    h1Count?: SortOrder
    seoScore?: SortOrder
    loadTime?: SortOrder
    businessScore?: SortOrder
  }

  export type BusinessMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    jobId?: SortOrder
    name?: SortOrder
    slug?: SortOrder
    phone?: SortOrder
    address?: SortOrder
    city?: SortOrder
    state?: SortOrder
    zip?: SortOrder
    country?: SortOrder
    website?: SortOrder
    email?: SortOrder
    rating?: SortOrder
    reviewCount?: SortOrder
    category?: SortOrder
    location?: SortOrder
    source?: SortOrder
    sourceUrl?: SortOrder
    createdAt?: SortOrder
    fingerprint?: SortOrder
    status?: SortOrder
    leadStatus?: SortOrder
    leadValue?: SortOrder
    priority?: SortOrder
    leadConvertedAt?: SortOrder
    sentimentScore?: SortOrder
    positiveReviews?: SortOrder
    negativeReviews?: SortOrder
    websiteStatus?: SortOrder
    language?: SortOrder
    techStack?: SortOrder
    hasSSL?: SortOrder
    hasTitle?: SortOrder
    hasMeta?: SortOrder
    h1Count?: SortOrder
    seoScore?: SortOrder
    loadTime?: SortOrder
    businessScore?: SortOrder
    opportunity?: SortOrder
    message?: SortOrder
    isHotLead?: SortOrder
    leadReason?: SortOrder
    lastAnalyzedAt?: SortOrder
    websiteScreenshot?: SortOrder
    screenshotDesktop?: SortOrder
    screenshotTablet?: SortOrder
    screenshotMobile?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    messageSent?: SortOrder
    lastMessageAt?: SortOrder
  }

  export type BusinessMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    jobId?: SortOrder
    name?: SortOrder
    slug?: SortOrder
    phone?: SortOrder
    address?: SortOrder
    city?: SortOrder
    state?: SortOrder
    zip?: SortOrder
    country?: SortOrder
    website?: SortOrder
    email?: SortOrder
    rating?: SortOrder
    reviewCount?: SortOrder
    category?: SortOrder
    location?: SortOrder
    source?: SortOrder
    sourceUrl?: SortOrder
    createdAt?: SortOrder
    fingerprint?: SortOrder
    status?: SortOrder
    leadStatus?: SortOrder
    leadValue?: SortOrder
    priority?: SortOrder
    leadConvertedAt?: SortOrder
    sentimentScore?: SortOrder
    positiveReviews?: SortOrder
    negativeReviews?: SortOrder
    websiteStatus?: SortOrder
    language?: SortOrder
    techStack?: SortOrder
    hasSSL?: SortOrder
    hasTitle?: SortOrder
    hasMeta?: SortOrder
    h1Count?: SortOrder
    seoScore?: SortOrder
    loadTime?: SortOrder
    businessScore?: SortOrder
    opportunity?: SortOrder
    message?: SortOrder
    isHotLead?: SortOrder
    leadReason?: SortOrder
    lastAnalyzedAt?: SortOrder
    websiteScreenshot?: SortOrder
    screenshotDesktop?: SortOrder
    screenshotTablet?: SortOrder
    screenshotMobile?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    messageSent?: SortOrder
    lastMessageAt?: SortOrder
  }

  export type BusinessSumOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    rating?: SortOrder
    reviewCount?: SortOrder
    leadValue?: SortOrder
    sentimentScore?: SortOrder
    positiveReviews?: SortOrder
    negativeReviews?: SortOrder
    h1Count?: SortOrder
    seoScore?: SortOrder
    loadTime?: SortOrder
    businessScore?: SortOrder
  }

  export type IntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }

  export type StringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type StringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    mode?: QueryMode
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type FloatNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedFloatNullableFilter<$PrismaModel>
    _min?: NestedFloatNullableFilter<$PrismaModel>
    _max?: NestedFloatNullableFilter<$PrismaModel>
  }

  export type IntNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedIntNullableFilter<$PrismaModel>
    _max?: NestedIntNullableFilter<$PrismaModel>
  }

  export type DateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type EnumBusinessStatusWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.BusinessStatus | EnumBusinessStatusFieldRefInput<$PrismaModel>
    in?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    notIn?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    not?: NestedEnumBusinessStatusWithAggregatesFilter<$PrismaModel> | $Enums.BusinessStatus
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumBusinessStatusFilter<$PrismaModel>
    _max?: NestedEnumBusinessStatusFilter<$PrismaModel>
  }

  export type EnumLeadStatusNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.LeadStatus | EnumLeadStatusFieldRefInput<$PrismaModel> | null
    in?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    notIn?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    not?: NestedEnumLeadStatusNullableWithAggregatesFilter<$PrismaModel> | $Enums.LeadStatus | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedEnumLeadStatusNullableFilter<$PrismaModel>
    _max?: NestedEnumLeadStatusNullableFilter<$PrismaModel>
  }

  export type DateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type BoolNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel> | null
    not?: NestedBoolNullableWithAggregatesFilter<$PrismaModel> | boolean | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedBoolNullableFilter<$PrismaModel>
    _max?: NestedBoolNullableFilter<$PrismaModel>
  }

  export type BoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type BusinessScalarRelationFilter = {
    is?: BusinessWhereInput
    isNot?: BusinessWhereInput
  }

  export type UserNullableScalarRelationFilter = {
    is?: UserWhereInput | null
    isNot?: UserWhereInput | null
  }

  export type BusinessReviewCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    businessId?: SortOrder
    reviewerName?: SortOrder
    reviewerImage?: SortOrder
    rating?: SortOrder
    reviewText?: SortOrder
    reviewDate?: SortOrder
    profileLink?: SortOrder
    source?: SortOrder
    images?: SortOrder
    createdAt?: SortOrder
  }

  export type BusinessReviewAvgOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    businessId?: SortOrder
    rating?: SortOrder
  }

  export type BusinessReviewMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    businessId?: SortOrder
    reviewerName?: SortOrder
    reviewerImage?: SortOrder
    rating?: SortOrder
    reviewText?: SortOrder
    reviewDate?: SortOrder
    profileLink?: SortOrder
    source?: SortOrder
    createdAt?: SortOrder
  }

  export type BusinessReviewMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    businessId?: SortOrder
    reviewerName?: SortOrder
    reviewerImage?: SortOrder
    rating?: SortOrder
    reviewText?: SortOrder
    reviewDate?: SortOrder
    profileLink?: SortOrder
    source?: SortOrder
    createdAt?: SortOrder
  }

  export type BusinessReviewSumOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    businessId?: SortOrder
    rating?: SortOrder
  }

  export type ScrapeJobCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
    current?: SortOrder
    status?: SortOrder
    error?: SortOrder
    updatedAt?: SortOrder
    createdAt?: SortOrder
  }

  export type ScrapeJobAvgOrderByAggregateInput = {
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
  }

  export type ScrapeJobMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
    current?: SortOrder
    status?: SortOrder
    error?: SortOrder
    updatedAt?: SortOrder
    createdAt?: SortOrder
  }

  export type ScrapeJobMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
    current?: SortOrder
    status?: SortOrder
    error?: SortOrder
    updatedAt?: SortOrder
    createdAt?: SortOrder
  }

  export type ScrapeJobSumOrderByAggregateInput = {
    userId?: SortOrder
    total?: SortOrder
    saved?: SortOrder
    duplicates?: SortOrder
  }

  export type EnumUserRoleFilter<$PrismaModel = never> = {
    equals?: $Enums.UserRole | EnumUserRoleFieldRefInput<$PrismaModel>
    in?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumUserRoleFilter<$PrismaModel> | $Enums.UserRole
  }

  export type BusinessListRelationFilter = {
    every?: BusinessWhereInput
    some?: BusinessWhereInput
    none?: BusinessWhereInput
  }

  export type ScrapeJobListRelationFilter = {
    every?: ScrapeJobWhereInput
    some?: ScrapeJobWhereInput
    none?: ScrapeJobWhereInput
  }

  export type AutosenderConfigNullableScalarRelationFilter = {
    is?: AutosenderConfigWhereInput | null
    isNot?: AutosenderConfigWhereInput | null
  }

  export type BusinessOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type ScrapeJobOrderByRelationAggregateInput = {
    _count?: SortOrder
  }

  export type UserCountOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    password?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type UserAvgOrderByAggregateInput = {
    id?: SortOrder
  }

  export type UserMaxOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    password?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type UserMinOrderByAggregateInput = {
    id?: SortOrder
    email?: SortOrder
    password?: SortOrder
    role?: SortOrder
    createdAt?: SortOrder
  }

  export type UserSumOrderByAggregateInput = {
    id?: SortOrder
  }

  export type EnumUserRoleWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.UserRole | EnumUserRoleFieldRefInput<$PrismaModel>
    in?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumUserRoleWithAggregatesFilter<$PrismaModel> | $Enums.UserRole
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumUserRoleFilter<$PrismaModel>
    _max?: NestedEnumUserRoleFilter<$PrismaModel>
  }

  export type EnumTimelineTypeFilter<$PrismaModel = never> = {
    equals?: $Enums.TimelineType | EnumTimelineTypeFieldRefInput<$PrismaModel>
    in?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    notIn?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    not?: NestedEnumTimelineTypeFilter<$PrismaModel> | $Enums.TimelineType
  }

  export type TimelineCountOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    type?: SortOrder
    content?: SortOrder
    source?: SortOrder
    nextFollowUp?: SortOrder
    createdAt?: SortOrder
  }

  export type TimelineAvgOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
  }

  export type TimelineMaxOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    type?: SortOrder
    content?: SortOrder
    source?: SortOrder
    nextFollowUp?: SortOrder
    createdAt?: SortOrder
  }

  export type TimelineMinOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    type?: SortOrder
    content?: SortOrder
    source?: SortOrder
    nextFollowUp?: SortOrder
    createdAt?: SortOrder
  }

  export type TimelineSumOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
  }

  export type EnumTimelineTypeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.TimelineType | EnumTimelineTypeFieldRefInput<$PrismaModel>
    in?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    notIn?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    not?: NestedEnumTimelineTypeWithAggregatesFilter<$PrismaModel> | $Enums.TimelineType
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumTimelineTypeFilter<$PrismaModel>
    _max?: NestedEnumTimelineTypeFilter<$PrismaModel>
  }

  export type AutosenderConfigCountOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    channelId?: SortOrder
    apiToken?: SortOrder
    messageTemplate?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AutosenderConfigAvgOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
  }

  export type AutosenderConfigMaxOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    channelId?: SortOrder
    apiToken?: SortOrder
    messageTemplate?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AutosenderConfigMinOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
    channelId?: SortOrder
    apiToken?: SortOrder
    messageTemplate?: SortOrder
    businessType?: SortOrder
    demoUrl?: SortOrder
    isActive?: SortOrder
    createdAt?: SortOrder
    updatedAt?: SortOrder
  }

  export type AutosenderConfigSumOrderByAggregateInput = {
    id?: SortOrder
    userId?: SortOrder
  }

  export type AutosenderLogCountOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    phone?: SortOrder
    message?: SortOrder
    status?: SortOrder
    error?: SortOrder
    createdAt?: SortOrder
  }

  export type AutosenderLogAvgOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
  }

  export type AutosenderLogMaxOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    phone?: SortOrder
    message?: SortOrder
    status?: SortOrder
    error?: SortOrder
    createdAt?: SortOrder
  }

  export type AutosenderLogMinOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
    phone?: SortOrder
    message?: SortOrder
    status?: SortOrder
    error?: SortOrder
    createdAt?: SortOrder
  }

  export type AutosenderLogSumOrderByAggregateInput = {
    id?: SortOrder
    businessId?: SortOrder
    userId?: SortOrder
  }

  export type BusinessCreateimagesInput = {
    set: string[]
  }

  export type BusinessReviewCreateNestedManyWithoutBusinessInput = {
    create?: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput> | BusinessReviewCreateWithoutBusinessInput[] | BusinessReviewUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutBusinessInput | BusinessReviewCreateOrConnectWithoutBusinessInput[]
    createMany?: BusinessReviewCreateManyBusinessInputEnvelope
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
  }

  export type TimelineCreateNestedManyWithoutBusinessInput = {
    create?: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput> | TimelineCreateWithoutBusinessInput[] | TimelineUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutBusinessInput | TimelineCreateOrConnectWithoutBusinessInput[]
    createMany?: TimelineCreateManyBusinessInputEnvelope
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
  }

  export type UserCreateNestedOneWithoutBusinessesInput = {
    create?: XOR<UserCreateWithoutBusinessesInput, UserUncheckedCreateWithoutBusinessesInput>
    connectOrCreate?: UserCreateOrConnectWithoutBusinessesInput
    connect?: UserWhereUniqueInput
  }

  export type AutosenderLogCreateNestedManyWithoutBusinessInput = {
    create?: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput> | AutosenderLogCreateWithoutBusinessInput[] | AutosenderLogUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutBusinessInput | AutosenderLogCreateOrConnectWithoutBusinessInput[]
    createMany?: AutosenderLogCreateManyBusinessInputEnvelope
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
  }

  export type BusinessReviewUncheckedCreateNestedManyWithoutBusinessInput = {
    create?: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput> | BusinessReviewCreateWithoutBusinessInput[] | BusinessReviewUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutBusinessInput | BusinessReviewCreateOrConnectWithoutBusinessInput[]
    createMany?: BusinessReviewCreateManyBusinessInputEnvelope
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
  }

  export type TimelineUncheckedCreateNestedManyWithoutBusinessInput = {
    create?: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput> | TimelineCreateWithoutBusinessInput[] | TimelineUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutBusinessInput | TimelineCreateOrConnectWithoutBusinessInput[]
    createMany?: TimelineCreateManyBusinessInputEnvelope
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
  }

  export type AutosenderLogUncheckedCreateNestedManyWithoutBusinessInput = {
    create?: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput> | AutosenderLogCreateWithoutBusinessInput[] | AutosenderLogUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutBusinessInput | AutosenderLogCreateOrConnectWithoutBusinessInput[]
    createMany?: AutosenderLogCreateManyBusinessInputEnvelope
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
  }

  export type NullableStringFieldUpdateOperationsInput = {
    set?: string | null
  }

  export type StringFieldUpdateOperationsInput = {
    set?: string
  }

  export type NullableFloatFieldUpdateOperationsInput = {
    set?: number | null
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type NullableIntFieldUpdateOperationsInput = {
    set?: number | null
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type BusinessUpdateimagesInput = {
    set?: string[]
    push?: string | string[]
  }

  export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string
  }

  export type EnumBusinessStatusFieldUpdateOperationsInput = {
    set?: $Enums.BusinessStatus
  }

  export type NullableEnumLeadStatusFieldUpdateOperationsInput = {
    set?: $Enums.LeadStatus | null
  }

  export type NullableDateTimeFieldUpdateOperationsInput = {
    set?: Date | string | null
  }

  export type NullableBoolFieldUpdateOperationsInput = {
    set?: boolean | null
  }

  export type BoolFieldUpdateOperationsInput = {
    set?: boolean
  }

  export type BusinessReviewUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput> | BusinessReviewCreateWithoutBusinessInput[] | BusinessReviewUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutBusinessInput | BusinessReviewCreateOrConnectWithoutBusinessInput[]
    upsert?: BusinessReviewUpsertWithWhereUniqueWithoutBusinessInput | BusinessReviewUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: BusinessReviewCreateManyBusinessInputEnvelope
    set?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    disconnect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    delete?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    update?: BusinessReviewUpdateWithWhereUniqueWithoutBusinessInput | BusinessReviewUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: BusinessReviewUpdateManyWithWhereWithoutBusinessInput | BusinessReviewUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
  }

  export type TimelineUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput> | TimelineCreateWithoutBusinessInput[] | TimelineUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutBusinessInput | TimelineCreateOrConnectWithoutBusinessInput[]
    upsert?: TimelineUpsertWithWhereUniqueWithoutBusinessInput | TimelineUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: TimelineCreateManyBusinessInputEnvelope
    set?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    disconnect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    delete?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    update?: TimelineUpdateWithWhereUniqueWithoutBusinessInput | TimelineUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: TimelineUpdateManyWithWhereWithoutBusinessInput | TimelineUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
  }

  export type UserUpdateOneRequiredWithoutBusinessesNestedInput = {
    create?: XOR<UserCreateWithoutBusinessesInput, UserUncheckedCreateWithoutBusinessesInput>
    connectOrCreate?: UserCreateOrConnectWithoutBusinessesInput
    upsert?: UserUpsertWithoutBusinessesInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutBusinessesInput, UserUpdateWithoutBusinessesInput>, UserUncheckedUpdateWithoutBusinessesInput>
  }

  export type AutosenderLogUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput> | AutosenderLogCreateWithoutBusinessInput[] | AutosenderLogUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutBusinessInput | AutosenderLogCreateOrConnectWithoutBusinessInput[]
    upsert?: AutosenderLogUpsertWithWhereUniqueWithoutBusinessInput | AutosenderLogUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: AutosenderLogCreateManyBusinessInputEnvelope
    set?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    disconnect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    delete?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    update?: AutosenderLogUpdateWithWhereUniqueWithoutBusinessInput | AutosenderLogUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: AutosenderLogUpdateManyWithWhereWithoutBusinessInput | AutosenderLogUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
  }

  export type IntFieldUpdateOperationsInput = {
    set?: number
    increment?: number
    decrement?: number
    multiply?: number
    divide?: number
  }

  export type BusinessReviewUncheckedUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput> | BusinessReviewCreateWithoutBusinessInput[] | BusinessReviewUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutBusinessInput | BusinessReviewCreateOrConnectWithoutBusinessInput[]
    upsert?: BusinessReviewUpsertWithWhereUniqueWithoutBusinessInput | BusinessReviewUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: BusinessReviewCreateManyBusinessInputEnvelope
    set?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    disconnect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    delete?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    update?: BusinessReviewUpdateWithWhereUniqueWithoutBusinessInput | BusinessReviewUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: BusinessReviewUpdateManyWithWhereWithoutBusinessInput | BusinessReviewUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
  }

  export type TimelineUncheckedUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput> | TimelineCreateWithoutBusinessInput[] | TimelineUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutBusinessInput | TimelineCreateOrConnectWithoutBusinessInput[]
    upsert?: TimelineUpsertWithWhereUniqueWithoutBusinessInput | TimelineUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: TimelineCreateManyBusinessInputEnvelope
    set?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    disconnect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    delete?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    update?: TimelineUpdateWithWhereUniqueWithoutBusinessInput | TimelineUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: TimelineUpdateManyWithWhereWithoutBusinessInput | TimelineUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
  }

  export type AutosenderLogUncheckedUpdateManyWithoutBusinessNestedInput = {
    create?: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput> | AutosenderLogCreateWithoutBusinessInput[] | AutosenderLogUncheckedCreateWithoutBusinessInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutBusinessInput | AutosenderLogCreateOrConnectWithoutBusinessInput[]
    upsert?: AutosenderLogUpsertWithWhereUniqueWithoutBusinessInput | AutosenderLogUpsertWithWhereUniqueWithoutBusinessInput[]
    createMany?: AutosenderLogCreateManyBusinessInputEnvelope
    set?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    disconnect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    delete?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    update?: AutosenderLogUpdateWithWhereUniqueWithoutBusinessInput | AutosenderLogUpdateWithWhereUniqueWithoutBusinessInput[]
    updateMany?: AutosenderLogUpdateManyWithWhereWithoutBusinessInput | AutosenderLogUpdateManyWithWhereWithoutBusinessInput[]
    deleteMany?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
  }

  export type BusinessReviewCreateimagesInput = {
    set: string[]
  }

  export type BusinessCreateNestedOneWithoutReviewsInput = {
    create?: XOR<BusinessCreateWithoutReviewsInput, BusinessUncheckedCreateWithoutReviewsInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutReviewsInput
    connect?: BusinessWhereUniqueInput
  }

  export type UserCreateNestedOneWithoutReviewsInput = {
    create?: XOR<UserCreateWithoutReviewsInput, UserUncheckedCreateWithoutReviewsInput>
    connectOrCreate?: UserCreateOrConnectWithoutReviewsInput
    connect?: UserWhereUniqueInput
  }

  export type BusinessReviewUpdateimagesInput = {
    set?: string[]
    push?: string | string[]
  }

  export type BusinessUpdateOneRequiredWithoutReviewsNestedInput = {
    create?: XOR<BusinessCreateWithoutReviewsInput, BusinessUncheckedCreateWithoutReviewsInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutReviewsInput
    upsert?: BusinessUpsertWithoutReviewsInput
    connect?: BusinessWhereUniqueInput
    update?: XOR<XOR<BusinessUpdateToOneWithWhereWithoutReviewsInput, BusinessUpdateWithoutReviewsInput>, BusinessUncheckedUpdateWithoutReviewsInput>
  }

  export type UserUpdateOneWithoutReviewsNestedInput = {
    create?: XOR<UserCreateWithoutReviewsInput, UserUncheckedCreateWithoutReviewsInput>
    connectOrCreate?: UserCreateOrConnectWithoutReviewsInput
    upsert?: UserUpsertWithoutReviewsInput
    disconnect?: UserWhereInput | boolean
    delete?: UserWhereInput | boolean
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutReviewsInput, UserUpdateWithoutReviewsInput>, UserUncheckedUpdateWithoutReviewsInput>
  }

  export type UserCreateNestedOneWithoutJobsInput = {
    create?: XOR<UserCreateWithoutJobsInput, UserUncheckedCreateWithoutJobsInput>
    connectOrCreate?: UserCreateOrConnectWithoutJobsInput
    connect?: UserWhereUniqueInput
  }

  export type UserUpdateOneRequiredWithoutJobsNestedInput = {
    create?: XOR<UserCreateWithoutJobsInput, UserUncheckedCreateWithoutJobsInput>
    connectOrCreate?: UserCreateOrConnectWithoutJobsInput
    upsert?: UserUpsertWithoutJobsInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutJobsInput, UserUpdateWithoutJobsInput>, UserUncheckedUpdateWithoutJobsInput>
  }

  export type BusinessCreateNestedManyWithoutUserInput = {
    create?: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput> | BusinessCreateWithoutUserInput[] | BusinessUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessCreateOrConnectWithoutUserInput | BusinessCreateOrConnectWithoutUserInput[]
    createMany?: BusinessCreateManyUserInputEnvelope
    connect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
  }

  export type ScrapeJobCreateNestedManyWithoutUserInput = {
    create?: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput> | ScrapeJobCreateWithoutUserInput[] | ScrapeJobUncheckedCreateWithoutUserInput[]
    connectOrCreate?: ScrapeJobCreateOrConnectWithoutUserInput | ScrapeJobCreateOrConnectWithoutUserInput[]
    createMany?: ScrapeJobCreateManyUserInputEnvelope
    connect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
  }

  export type BusinessReviewCreateNestedManyWithoutUserInput = {
    create?: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput> | BusinessReviewCreateWithoutUserInput[] | BusinessReviewUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutUserInput | BusinessReviewCreateOrConnectWithoutUserInput[]
    createMany?: BusinessReviewCreateManyUserInputEnvelope
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
  }

  export type TimelineCreateNestedManyWithoutUserInput = {
    create?: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput> | TimelineCreateWithoutUserInput[] | TimelineUncheckedCreateWithoutUserInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutUserInput | TimelineCreateOrConnectWithoutUserInput[]
    createMany?: TimelineCreateManyUserInputEnvelope
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
  }

  export type AutosenderLogCreateNestedManyWithoutUserInput = {
    create?: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput> | AutosenderLogCreateWithoutUserInput[] | AutosenderLogUncheckedCreateWithoutUserInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutUserInput | AutosenderLogCreateOrConnectWithoutUserInput[]
    createMany?: AutosenderLogCreateManyUserInputEnvelope
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
  }

  export type AutosenderConfigCreateNestedOneWithoutUserInput = {
    create?: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
    connectOrCreate?: AutosenderConfigCreateOrConnectWithoutUserInput
    connect?: AutosenderConfigWhereUniqueInput
  }

  export type BusinessUncheckedCreateNestedManyWithoutUserInput = {
    create?: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput> | BusinessCreateWithoutUserInput[] | BusinessUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessCreateOrConnectWithoutUserInput | BusinessCreateOrConnectWithoutUserInput[]
    createMany?: BusinessCreateManyUserInputEnvelope
    connect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
  }

  export type ScrapeJobUncheckedCreateNestedManyWithoutUserInput = {
    create?: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput> | ScrapeJobCreateWithoutUserInput[] | ScrapeJobUncheckedCreateWithoutUserInput[]
    connectOrCreate?: ScrapeJobCreateOrConnectWithoutUserInput | ScrapeJobCreateOrConnectWithoutUserInput[]
    createMany?: ScrapeJobCreateManyUserInputEnvelope
    connect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
  }

  export type BusinessReviewUncheckedCreateNestedManyWithoutUserInput = {
    create?: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput> | BusinessReviewCreateWithoutUserInput[] | BusinessReviewUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutUserInput | BusinessReviewCreateOrConnectWithoutUserInput[]
    createMany?: BusinessReviewCreateManyUserInputEnvelope
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
  }

  export type TimelineUncheckedCreateNestedManyWithoutUserInput = {
    create?: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput> | TimelineCreateWithoutUserInput[] | TimelineUncheckedCreateWithoutUserInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutUserInput | TimelineCreateOrConnectWithoutUserInput[]
    createMany?: TimelineCreateManyUserInputEnvelope
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
  }

  export type AutosenderLogUncheckedCreateNestedManyWithoutUserInput = {
    create?: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput> | AutosenderLogCreateWithoutUserInput[] | AutosenderLogUncheckedCreateWithoutUserInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutUserInput | AutosenderLogCreateOrConnectWithoutUserInput[]
    createMany?: AutosenderLogCreateManyUserInputEnvelope
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
  }

  export type AutosenderConfigUncheckedCreateNestedOneWithoutUserInput = {
    create?: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
    connectOrCreate?: AutosenderConfigCreateOrConnectWithoutUserInput
    connect?: AutosenderConfigWhereUniqueInput
  }

  export type EnumUserRoleFieldUpdateOperationsInput = {
    set?: $Enums.UserRole
  }

  export type BusinessUpdateManyWithoutUserNestedInput = {
    create?: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput> | BusinessCreateWithoutUserInput[] | BusinessUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessCreateOrConnectWithoutUserInput | BusinessCreateOrConnectWithoutUserInput[]
    upsert?: BusinessUpsertWithWhereUniqueWithoutUserInput | BusinessUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: BusinessCreateManyUserInputEnvelope
    set?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    disconnect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    delete?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    connect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    update?: BusinessUpdateWithWhereUniqueWithoutUserInput | BusinessUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: BusinessUpdateManyWithWhereWithoutUserInput | BusinessUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: BusinessScalarWhereInput | BusinessScalarWhereInput[]
  }

  export type ScrapeJobUpdateManyWithoutUserNestedInput = {
    create?: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput> | ScrapeJobCreateWithoutUserInput[] | ScrapeJobUncheckedCreateWithoutUserInput[]
    connectOrCreate?: ScrapeJobCreateOrConnectWithoutUserInput | ScrapeJobCreateOrConnectWithoutUserInput[]
    upsert?: ScrapeJobUpsertWithWhereUniqueWithoutUserInput | ScrapeJobUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: ScrapeJobCreateManyUserInputEnvelope
    set?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    disconnect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    delete?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    connect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    update?: ScrapeJobUpdateWithWhereUniqueWithoutUserInput | ScrapeJobUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: ScrapeJobUpdateManyWithWhereWithoutUserInput | ScrapeJobUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: ScrapeJobScalarWhereInput | ScrapeJobScalarWhereInput[]
  }

  export type BusinessReviewUpdateManyWithoutUserNestedInput = {
    create?: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput> | BusinessReviewCreateWithoutUserInput[] | BusinessReviewUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutUserInput | BusinessReviewCreateOrConnectWithoutUserInput[]
    upsert?: BusinessReviewUpsertWithWhereUniqueWithoutUserInput | BusinessReviewUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: BusinessReviewCreateManyUserInputEnvelope
    set?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    disconnect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    delete?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    update?: BusinessReviewUpdateWithWhereUniqueWithoutUserInput | BusinessReviewUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: BusinessReviewUpdateManyWithWhereWithoutUserInput | BusinessReviewUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
  }

  export type TimelineUpdateManyWithoutUserNestedInput = {
    create?: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput> | TimelineCreateWithoutUserInput[] | TimelineUncheckedCreateWithoutUserInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutUserInput | TimelineCreateOrConnectWithoutUserInput[]
    upsert?: TimelineUpsertWithWhereUniqueWithoutUserInput | TimelineUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: TimelineCreateManyUserInputEnvelope
    set?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    disconnect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    delete?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    update?: TimelineUpdateWithWhereUniqueWithoutUserInput | TimelineUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: TimelineUpdateManyWithWhereWithoutUserInput | TimelineUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
  }

  export type AutosenderLogUpdateManyWithoutUserNestedInput = {
    create?: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput> | AutosenderLogCreateWithoutUserInput[] | AutosenderLogUncheckedCreateWithoutUserInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutUserInput | AutosenderLogCreateOrConnectWithoutUserInput[]
    upsert?: AutosenderLogUpsertWithWhereUniqueWithoutUserInput | AutosenderLogUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: AutosenderLogCreateManyUserInputEnvelope
    set?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    disconnect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    delete?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    update?: AutosenderLogUpdateWithWhereUniqueWithoutUserInput | AutosenderLogUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: AutosenderLogUpdateManyWithWhereWithoutUserInput | AutosenderLogUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
  }

  export type AutosenderConfigUpdateOneWithoutUserNestedInput = {
    create?: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
    connectOrCreate?: AutosenderConfigCreateOrConnectWithoutUserInput
    upsert?: AutosenderConfigUpsertWithoutUserInput
    disconnect?: AutosenderConfigWhereInput | boolean
    delete?: AutosenderConfigWhereInput | boolean
    connect?: AutosenderConfigWhereUniqueInput
    update?: XOR<XOR<AutosenderConfigUpdateToOneWithWhereWithoutUserInput, AutosenderConfigUpdateWithoutUserInput>, AutosenderConfigUncheckedUpdateWithoutUserInput>
  }

  export type BusinessUncheckedUpdateManyWithoutUserNestedInput = {
    create?: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput> | BusinessCreateWithoutUserInput[] | BusinessUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessCreateOrConnectWithoutUserInput | BusinessCreateOrConnectWithoutUserInput[]
    upsert?: BusinessUpsertWithWhereUniqueWithoutUserInput | BusinessUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: BusinessCreateManyUserInputEnvelope
    set?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    disconnect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    delete?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    connect?: BusinessWhereUniqueInput | BusinessWhereUniqueInput[]
    update?: BusinessUpdateWithWhereUniqueWithoutUserInput | BusinessUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: BusinessUpdateManyWithWhereWithoutUserInput | BusinessUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: BusinessScalarWhereInput | BusinessScalarWhereInput[]
  }

  export type ScrapeJobUncheckedUpdateManyWithoutUserNestedInput = {
    create?: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput> | ScrapeJobCreateWithoutUserInput[] | ScrapeJobUncheckedCreateWithoutUserInput[]
    connectOrCreate?: ScrapeJobCreateOrConnectWithoutUserInput | ScrapeJobCreateOrConnectWithoutUserInput[]
    upsert?: ScrapeJobUpsertWithWhereUniqueWithoutUserInput | ScrapeJobUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: ScrapeJobCreateManyUserInputEnvelope
    set?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    disconnect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    delete?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    connect?: ScrapeJobWhereUniqueInput | ScrapeJobWhereUniqueInput[]
    update?: ScrapeJobUpdateWithWhereUniqueWithoutUserInput | ScrapeJobUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: ScrapeJobUpdateManyWithWhereWithoutUserInput | ScrapeJobUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: ScrapeJobScalarWhereInput | ScrapeJobScalarWhereInput[]
  }

  export type BusinessReviewUncheckedUpdateManyWithoutUserNestedInput = {
    create?: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput> | BusinessReviewCreateWithoutUserInput[] | BusinessReviewUncheckedCreateWithoutUserInput[]
    connectOrCreate?: BusinessReviewCreateOrConnectWithoutUserInput | BusinessReviewCreateOrConnectWithoutUserInput[]
    upsert?: BusinessReviewUpsertWithWhereUniqueWithoutUserInput | BusinessReviewUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: BusinessReviewCreateManyUserInputEnvelope
    set?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    disconnect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    delete?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    connect?: BusinessReviewWhereUniqueInput | BusinessReviewWhereUniqueInput[]
    update?: BusinessReviewUpdateWithWhereUniqueWithoutUserInput | BusinessReviewUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: BusinessReviewUpdateManyWithWhereWithoutUserInput | BusinessReviewUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
  }

  export type TimelineUncheckedUpdateManyWithoutUserNestedInput = {
    create?: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput> | TimelineCreateWithoutUserInput[] | TimelineUncheckedCreateWithoutUserInput[]
    connectOrCreate?: TimelineCreateOrConnectWithoutUserInput | TimelineCreateOrConnectWithoutUserInput[]
    upsert?: TimelineUpsertWithWhereUniqueWithoutUserInput | TimelineUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: TimelineCreateManyUserInputEnvelope
    set?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    disconnect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    delete?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    connect?: TimelineWhereUniqueInput | TimelineWhereUniqueInput[]
    update?: TimelineUpdateWithWhereUniqueWithoutUserInput | TimelineUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: TimelineUpdateManyWithWhereWithoutUserInput | TimelineUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
  }

  export type AutosenderLogUncheckedUpdateManyWithoutUserNestedInput = {
    create?: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput> | AutosenderLogCreateWithoutUserInput[] | AutosenderLogUncheckedCreateWithoutUserInput[]
    connectOrCreate?: AutosenderLogCreateOrConnectWithoutUserInput | AutosenderLogCreateOrConnectWithoutUserInput[]
    upsert?: AutosenderLogUpsertWithWhereUniqueWithoutUserInput | AutosenderLogUpsertWithWhereUniqueWithoutUserInput[]
    createMany?: AutosenderLogCreateManyUserInputEnvelope
    set?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    disconnect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    delete?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    connect?: AutosenderLogWhereUniqueInput | AutosenderLogWhereUniqueInput[]
    update?: AutosenderLogUpdateWithWhereUniqueWithoutUserInput | AutosenderLogUpdateWithWhereUniqueWithoutUserInput[]
    updateMany?: AutosenderLogUpdateManyWithWhereWithoutUserInput | AutosenderLogUpdateManyWithWhereWithoutUserInput[]
    deleteMany?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
  }

  export type AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput = {
    create?: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
    connectOrCreate?: AutosenderConfigCreateOrConnectWithoutUserInput
    upsert?: AutosenderConfigUpsertWithoutUserInput
    disconnect?: AutosenderConfigWhereInput | boolean
    delete?: AutosenderConfigWhereInput | boolean
    connect?: AutosenderConfigWhereUniqueInput
    update?: XOR<XOR<AutosenderConfigUpdateToOneWithWhereWithoutUserInput, AutosenderConfigUpdateWithoutUserInput>, AutosenderConfigUncheckedUpdateWithoutUserInput>
  }

  export type BusinessCreateNestedOneWithoutTimelinesInput = {
    create?: XOR<BusinessCreateWithoutTimelinesInput, BusinessUncheckedCreateWithoutTimelinesInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutTimelinesInput
    connect?: BusinessWhereUniqueInput
  }

  export type UserCreateNestedOneWithoutTimelinesInput = {
    create?: XOR<UserCreateWithoutTimelinesInput, UserUncheckedCreateWithoutTimelinesInput>
    connectOrCreate?: UserCreateOrConnectWithoutTimelinesInput
    connect?: UserWhereUniqueInput
  }

  export type EnumTimelineTypeFieldUpdateOperationsInput = {
    set?: $Enums.TimelineType
  }

  export type BusinessUpdateOneRequiredWithoutTimelinesNestedInput = {
    create?: XOR<BusinessCreateWithoutTimelinesInput, BusinessUncheckedCreateWithoutTimelinesInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutTimelinesInput
    upsert?: BusinessUpsertWithoutTimelinesInput
    connect?: BusinessWhereUniqueInput
    update?: XOR<XOR<BusinessUpdateToOneWithWhereWithoutTimelinesInput, BusinessUpdateWithoutTimelinesInput>, BusinessUncheckedUpdateWithoutTimelinesInput>
  }

  export type UserUpdateOneRequiredWithoutTimelinesNestedInput = {
    create?: XOR<UserCreateWithoutTimelinesInput, UserUncheckedCreateWithoutTimelinesInput>
    connectOrCreate?: UserCreateOrConnectWithoutTimelinesInput
    upsert?: UserUpsertWithoutTimelinesInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutTimelinesInput, UserUpdateWithoutTimelinesInput>, UserUncheckedUpdateWithoutTimelinesInput>
  }

  export type UserCreateNestedOneWithoutAutosenderConfigInput = {
    create?: XOR<UserCreateWithoutAutosenderConfigInput, UserUncheckedCreateWithoutAutosenderConfigInput>
    connectOrCreate?: UserCreateOrConnectWithoutAutosenderConfigInput
    connect?: UserWhereUniqueInput
  }

  export type UserUpdateOneRequiredWithoutAutosenderConfigNestedInput = {
    create?: XOR<UserCreateWithoutAutosenderConfigInput, UserUncheckedCreateWithoutAutosenderConfigInput>
    connectOrCreate?: UserCreateOrConnectWithoutAutosenderConfigInput
    upsert?: UserUpsertWithoutAutosenderConfigInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutAutosenderConfigInput, UserUpdateWithoutAutosenderConfigInput>, UserUncheckedUpdateWithoutAutosenderConfigInput>
  }

  export type BusinessCreateNestedOneWithoutAutoLogsInput = {
    create?: XOR<BusinessCreateWithoutAutoLogsInput, BusinessUncheckedCreateWithoutAutoLogsInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutAutoLogsInput
    connect?: BusinessWhereUniqueInput
  }

  export type UserCreateNestedOneWithoutAutoLogsInput = {
    create?: XOR<UserCreateWithoutAutoLogsInput, UserUncheckedCreateWithoutAutoLogsInput>
    connectOrCreate?: UserCreateOrConnectWithoutAutoLogsInput
    connect?: UserWhereUniqueInput
  }

  export type BusinessUpdateOneRequiredWithoutAutoLogsNestedInput = {
    create?: XOR<BusinessCreateWithoutAutoLogsInput, BusinessUncheckedCreateWithoutAutoLogsInput>
    connectOrCreate?: BusinessCreateOrConnectWithoutAutoLogsInput
    upsert?: BusinessUpsertWithoutAutoLogsInput
    connect?: BusinessWhereUniqueInput
    update?: XOR<XOR<BusinessUpdateToOneWithWhereWithoutAutoLogsInput, BusinessUpdateWithoutAutoLogsInput>, BusinessUncheckedUpdateWithoutAutoLogsInput>
  }

  export type UserUpdateOneRequiredWithoutAutoLogsNestedInput = {
    create?: XOR<UserCreateWithoutAutoLogsInput, UserUncheckedCreateWithoutAutoLogsInput>
    connectOrCreate?: UserCreateOrConnectWithoutAutoLogsInput
    upsert?: UserUpsertWithoutAutoLogsInput
    connect?: UserWhereUniqueInput
    update?: XOR<XOR<UserUpdateToOneWithWhereWithoutAutoLogsInput, UserUpdateWithoutAutoLogsInput>, UserUncheckedUpdateWithoutAutoLogsInput>
  }

  export type NestedIntFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntFilter<$PrismaModel> | number
  }

  export type NestedStringNullableFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableFilter<$PrismaModel> | string | null
  }

  export type NestedStringFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringFilter<$PrismaModel> | string
  }

  export type NestedFloatNullableFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableFilter<$PrismaModel> | number | null
  }

  export type NestedIntNullableFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableFilter<$PrismaModel> | number | null
  }

  export type NestedDateTimeFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeFilter<$PrismaModel> | Date | string
  }

  export type NestedEnumBusinessStatusFilter<$PrismaModel = never> = {
    equals?: $Enums.BusinessStatus | EnumBusinessStatusFieldRefInput<$PrismaModel>
    in?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    notIn?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    not?: NestedEnumBusinessStatusFilter<$PrismaModel> | $Enums.BusinessStatus
  }

  export type NestedEnumLeadStatusNullableFilter<$PrismaModel = never> = {
    equals?: $Enums.LeadStatus | EnumLeadStatusFieldRefInput<$PrismaModel> | null
    in?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    notIn?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    not?: NestedEnumLeadStatusNullableFilter<$PrismaModel> | $Enums.LeadStatus | null
  }

  export type NestedDateTimeNullableFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableFilter<$PrismaModel> | Date | string | null
  }

  export type NestedBoolNullableFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel> | null
    not?: NestedBoolNullableFilter<$PrismaModel> | boolean | null
  }

  export type NestedBoolFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolFilter<$PrismaModel> | boolean
  }

  export type NestedIntWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel>
    in?: number[] | ListIntFieldRefInput<$PrismaModel>
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel>
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntWithAggregatesFilter<$PrismaModel> | number
    _count?: NestedIntFilter<$PrismaModel>
    _avg?: NestedFloatFilter<$PrismaModel>
    _sum?: NestedIntFilter<$PrismaModel>
    _min?: NestedIntFilter<$PrismaModel>
    _max?: NestedIntFilter<$PrismaModel>
  }

  export type NestedFloatFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel>
    in?: number[] | ListFloatFieldRefInput<$PrismaModel>
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel>
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatFilter<$PrismaModel> | number
  }

  export type NestedStringNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel> | null
    in?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel> | null
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringNullableWithAggregatesFilter<$PrismaModel> | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedStringNullableFilter<$PrismaModel>
    _max?: NestedStringNullableFilter<$PrismaModel>
  }

  export type NestedStringWithAggregatesFilter<$PrismaModel = never> = {
    equals?: string | StringFieldRefInput<$PrismaModel>
    in?: string[] | ListStringFieldRefInput<$PrismaModel>
    notIn?: string[] | ListStringFieldRefInput<$PrismaModel>
    lt?: string | StringFieldRefInput<$PrismaModel>
    lte?: string | StringFieldRefInput<$PrismaModel>
    gt?: string | StringFieldRefInput<$PrismaModel>
    gte?: string | StringFieldRefInput<$PrismaModel>
    contains?: string | StringFieldRefInput<$PrismaModel>
    startsWith?: string | StringFieldRefInput<$PrismaModel>
    endsWith?: string | StringFieldRefInput<$PrismaModel>
    not?: NestedStringWithAggregatesFilter<$PrismaModel> | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedStringFilter<$PrismaModel>
    _max?: NestedStringFilter<$PrismaModel>
  }

  export type NestedFloatNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | FloatFieldRefInput<$PrismaModel> | null
    in?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListFloatFieldRefInput<$PrismaModel> | null
    lt?: number | FloatFieldRefInput<$PrismaModel>
    lte?: number | FloatFieldRefInput<$PrismaModel>
    gt?: number | FloatFieldRefInput<$PrismaModel>
    gte?: number | FloatFieldRefInput<$PrismaModel>
    not?: NestedFloatNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedFloatNullableFilter<$PrismaModel>
    _min?: NestedFloatNullableFilter<$PrismaModel>
    _max?: NestedFloatNullableFilter<$PrismaModel>
  }

  export type NestedIntNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: number | IntFieldRefInput<$PrismaModel> | null
    in?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    notIn?: number[] | ListIntFieldRefInput<$PrismaModel> | null
    lt?: number | IntFieldRefInput<$PrismaModel>
    lte?: number | IntFieldRefInput<$PrismaModel>
    gt?: number | IntFieldRefInput<$PrismaModel>
    gte?: number | IntFieldRefInput<$PrismaModel>
    not?: NestedIntNullableWithAggregatesFilter<$PrismaModel> | number | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _avg?: NestedFloatNullableFilter<$PrismaModel>
    _sum?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedIntNullableFilter<$PrismaModel>
    _max?: NestedIntNullableFilter<$PrismaModel>
  }

  export type NestedDateTimeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel>
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeWithAggregatesFilter<$PrismaModel> | Date | string
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedDateTimeFilter<$PrismaModel>
    _max?: NestedDateTimeFilter<$PrismaModel>
  }

  export type NestedEnumBusinessStatusWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.BusinessStatus | EnumBusinessStatusFieldRefInput<$PrismaModel>
    in?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    notIn?: $Enums.BusinessStatus[] | ListEnumBusinessStatusFieldRefInput<$PrismaModel>
    not?: NestedEnumBusinessStatusWithAggregatesFilter<$PrismaModel> | $Enums.BusinessStatus
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumBusinessStatusFilter<$PrismaModel>
    _max?: NestedEnumBusinessStatusFilter<$PrismaModel>
  }

  export type NestedEnumLeadStatusNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.LeadStatus | EnumLeadStatusFieldRefInput<$PrismaModel> | null
    in?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    notIn?: $Enums.LeadStatus[] | ListEnumLeadStatusFieldRefInput<$PrismaModel> | null
    not?: NestedEnumLeadStatusNullableWithAggregatesFilter<$PrismaModel> | $Enums.LeadStatus | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedEnumLeadStatusNullableFilter<$PrismaModel>
    _max?: NestedEnumLeadStatusNullableFilter<$PrismaModel>
  }

  export type NestedDateTimeNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: Date | string | DateTimeFieldRefInput<$PrismaModel> | null
    in?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    notIn?: Date[] | string[] | ListDateTimeFieldRefInput<$PrismaModel> | null
    lt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    lte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gt?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    gte?: Date | string | DateTimeFieldRefInput<$PrismaModel>
    not?: NestedDateTimeNullableWithAggregatesFilter<$PrismaModel> | Date | string | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedDateTimeNullableFilter<$PrismaModel>
    _max?: NestedDateTimeNullableFilter<$PrismaModel>
  }

  export type NestedBoolNullableWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel> | null
    not?: NestedBoolNullableWithAggregatesFilter<$PrismaModel> | boolean | null
    _count?: NestedIntNullableFilter<$PrismaModel>
    _min?: NestedBoolNullableFilter<$PrismaModel>
    _max?: NestedBoolNullableFilter<$PrismaModel>
  }

  export type NestedBoolWithAggregatesFilter<$PrismaModel = never> = {
    equals?: boolean | BooleanFieldRefInput<$PrismaModel>
    not?: NestedBoolWithAggregatesFilter<$PrismaModel> | boolean
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedBoolFilter<$PrismaModel>
    _max?: NestedBoolFilter<$PrismaModel>
  }

  export type NestedEnumUserRoleFilter<$PrismaModel = never> = {
    equals?: $Enums.UserRole | EnumUserRoleFieldRefInput<$PrismaModel>
    in?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumUserRoleFilter<$PrismaModel> | $Enums.UserRole
  }

  export type NestedEnumUserRoleWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.UserRole | EnumUserRoleFieldRefInput<$PrismaModel>
    in?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    notIn?: $Enums.UserRole[] | ListEnumUserRoleFieldRefInput<$PrismaModel>
    not?: NestedEnumUserRoleWithAggregatesFilter<$PrismaModel> | $Enums.UserRole
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumUserRoleFilter<$PrismaModel>
    _max?: NestedEnumUserRoleFilter<$PrismaModel>
  }

  export type NestedEnumTimelineTypeFilter<$PrismaModel = never> = {
    equals?: $Enums.TimelineType | EnumTimelineTypeFieldRefInput<$PrismaModel>
    in?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    notIn?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    not?: NestedEnumTimelineTypeFilter<$PrismaModel> | $Enums.TimelineType
  }

  export type NestedEnumTimelineTypeWithAggregatesFilter<$PrismaModel = never> = {
    equals?: $Enums.TimelineType | EnumTimelineTypeFieldRefInput<$PrismaModel>
    in?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    notIn?: $Enums.TimelineType[] | ListEnumTimelineTypeFieldRefInput<$PrismaModel>
    not?: NestedEnumTimelineTypeWithAggregatesFilter<$PrismaModel> | $Enums.TimelineType
    _count?: NestedIntFilter<$PrismaModel>
    _min?: NestedEnumTimelineTypeFilter<$PrismaModel>
    _max?: NestedEnumTimelineTypeFilter<$PrismaModel>
  }

  export type BusinessReviewCreateWithoutBusinessInput = {
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
    user?: UserCreateNestedOneWithoutReviewsInput
  }

  export type BusinessReviewUncheckedCreateWithoutBusinessInput = {
    id?: number
    userId?: number | null
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type BusinessReviewCreateOrConnectWithoutBusinessInput = {
    where: BusinessReviewWhereUniqueInput
    create: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput>
  }

  export type BusinessReviewCreateManyBusinessInputEnvelope = {
    data: BusinessReviewCreateManyBusinessInput | BusinessReviewCreateManyBusinessInput[]
    skipDuplicates?: boolean
  }

  export type TimelineCreateWithoutBusinessInput = {
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
    user: UserCreateNestedOneWithoutTimelinesInput
  }

  export type TimelineUncheckedCreateWithoutBusinessInput = {
    id?: number
    userId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type TimelineCreateOrConnectWithoutBusinessInput = {
    where: TimelineWhereUniqueInput
    create: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput>
  }

  export type TimelineCreateManyBusinessInputEnvelope = {
    data: TimelineCreateManyBusinessInput | TimelineCreateManyBusinessInput[]
    skipDuplicates?: boolean
  }

  export type UserCreateWithoutBusinessesInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutBusinessesInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutBusinessesInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutBusinessesInput, UserUncheckedCreateWithoutBusinessesInput>
  }

  export type AutosenderLogCreateWithoutBusinessInput = {
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
    user: UserCreateNestedOneWithoutAutoLogsInput
  }

  export type AutosenderLogUncheckedCreateWithoutBusinessInput = {
    id?: number
    userId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type AutosenderLogCreateOrConnectWithoutBusinessInput = {
    where: AutosenderLogWhereUniqueInput
    create: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput>
  }

  export type AutosenderLogCreateManyBusinessInputEnvelope = {
    data: AutosenderLogCreateManyBusinessInput | AutosenderLogCreateManyBusinessInput[]
    skipDuplicates?: boolean
  }

  export type BusinessReviewUpsertWithWhereUniqueWithoutBusinessInput = {
    where: BusinessReviewWhereUniqueInput
    update: XOR<BusinessReviewUpdateWithoutBusinessInput, BusinessReviewUncheckedUpdateWithoutBusinessInput>
    create: XOR<BusinessReviewCreateWithoutBusinessInput, BusinessReviewUncheckedCreateWithoutBusinessInput>
  }

  export type BusinessReviewUpdateWithWhereUniqueWithoutBusinessInput = {
    where: BusinessReviewWhereUniqueInput
    data: XOR<BusinessReviewUpdateWithoutBusinessInput, BusinessReviewUncheckedUpdateWithoutBusinessInput>
  }

  export type BusinessReviewUpdateManyWithWhereWithoutBusinessInput = {
    where: BusinessReviewScalarWhereInput
    data: XOR<BusinessReviewUpdateManyMutationInput, BusinessReviewUncheckedUpdateManyWithoutBusinessInput>
  }

  export type BusinessReviewScalarWhereInput = {
    AND?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
    OR?: BusinessReviewScalarWhereInput[]
    NOT?: BusinessReviewScalarWhereInput | BusinessReviewScalarWhereInput[]
    id?: IntFilter<"BusinessReview"> | number
    userId?: IntNullableFilter<"BusinessReview"> | number | null
    businessId?: IntFilter<"BusinessReview"> | number
    reviewerName?: StringNullableFilter<"BusinessReview"> | string | null
    reviewerImage?: StringNullableFilter<"BusinessReview"> | string | null
    rating?: FloatNullableFilter<"BusinessReview"> | number | null
    reviewText?: StringNullableFilter<"BusinessReview"> | string | null
    reviewDate?: StringNullableFilter<"BusinessReview"> | string | null
    profileLink?: StringNullableFilter<"BusinessReview"> | string | null
    source?: StringNullableFilter<"BusinessReview"> | string | null
    images?: StringNullableListFilter<"BusinessReview">
    createdAt?: DateTimeFilter<"BusinessReview"> | Date | string
  }

  export type TimelineUpsertWithWhereUniqueWithoutBusinessInput = {
    where: TimelineWhereUniqueInput
    update: XOR<TimelineUpdateWithoutBusinessInput, TimelineUncheckedUpdateWithoutBusinessInput>
    create: XOR<TimelineCreateWithoutBusinessInput, TimelineUncheckedCreateWithoutBusinessInput>
  }

  export type TimelineUpdateWithWhereUniqueWithoutBusinessInput = {
    where: TimelineWhereUniqueInput
    data: XOR<TimelineUpdateWithoutBusinessInput, TimelineUncheckedUpdateWithoutBusinessInput>
  }

  export type TimelineUpdateManyWithWhereWithoutBusinessInput = {
    where: TimelineScalarWhereInput
    data: XOR<TimelineUpdateManyMutationInput, TimelineUncheckedUpdateManyWithoutBusinessInput>
  }

  export type TimelineScalarWhereInput = {
    AND?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
    OR?: TimelineScalarWhereInput[]
    NOT?: TimelineScalarWhereInput | TimelineScalarWhereInput[]
    id?: IntFilter<"Timeline"> | number
    businessId?: IntFilter<"Timeline"> | number
    userId?: IntFilter<"Timeline"> | number
    type?: EnumTimelineTypeFilter<"Timeline"> | $Enums.TimelineType
    content?: StringNullableFilter<"Timeline"> | string | null
    source?: StringNullableFilter<"Timeline"> | string | null
    nextFollowUp?: DateTimeNullableFilter<"Timeline"> | Date | string | null
    createdAt?: DateTimeFilter<"Timeline"> | Date | string
  }

  export type UserUpsertWithoutBusinessesInput = {
    update: XOR<UserUpdateWithoutBusinessesInput, UserUncheckedUpdateWithoutBusinessesInput>
    create: XOR<UserCreateWithoutBusinessesInput, UserUncheckedCreateWithoutBusinessesInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutBusinessesInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutBusinessesInput, UserUncheckedUpdateWithoutBusinessesInput>
  }

  export type UserUpdateWithoutBusinessesInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutBusinessesInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type AutosenderLogUpsertWithWhereUniqueWithoutBusinessInput = {
    where: AutosenderLogWhereUniqueInput
    update: XOR<AutosenderLogUpdateWithoutBusinessInput, AutosenderLogUncheckedUpdateWithoutBusinessInput>
    create: XOR<AutosenderLogCreateWithoutBusinessInput, AutosenderLogUncheckedCreateWithoutBusinessInput>
  }

  export type AutosenderLogUpdateWithWhereUniqueWithoutBusinessInput = {
    where: AutosenderLogWhereUniqueInput
    data: XOR<AutosenderLogUpdateWithoutBusinessInput, AutosenderLogUncheckedUpdateWithoutBusinessInput>
  }

  export type AutosenderLogUpdateManyWithWhereWithoutBusinessInput = {
    where: AutosenderLogScalarWhereInput
    data: XOR<AutosenderLogUpdateManyMutationInput, AutosenderLogUncheckedUpdateManyWithoutBusinessInput>
  }

  export type AutosenderLogScalarWhereInput = {
    AND?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
    OR?: AutosenderLogScalarWhereInput[]
    NOT?: AutosenderLogScalarWhereInput | AutosenderLogScalarWhereInput[]
    id?: IntFilter<"AutosenderLog"> | number
    businessId?: IntFilter<"AutosenderLog"> | number
    userId?: IntFilter<"AutosenderLog"> | number
    phone?: StringFilter<"AutosenderLog"> | string
    message?: StringFilter<"AutosenderLog"> | string
    status?: StringFilter<"AutosenderLog"> | string
    error?: StringNullableFilter<"AutosenderLog"> | string | null
    createdAt?: DateTimeFilter<"AutosenderLog"> | Date | string
  }

  export type BusinessCreateWithoutReviewsInput = {
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    timelines?: TimelineCreateNestedManyWithoutBusinessInput
    user: UserCreateNestedOneWithoutBusinessesInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutBusinessInput
  }

  export type BusinessUncheckedCreateWithoutReviewsInput = {
    id?: number
    userId: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    timelines?: TimelineUncheckedCreateNestedManyWithoutBusinessInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutBusinessInput
  }

  export type BusinessCreateOrConnectWithoutReviewsInput = {
    where: BusinessWhereUniqueInput
    create: XOR<BusinessCreateWithoutReviewsInput, BusinessUncheckedCreateWithoutReviewsInput>
  }

  export type UserCreateWithoutReviewsInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutReviewsInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutReviewsInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutReviewsInput, UserUncheckedCreateWithoutReviewsInput>
  }

  export type BusinessUpsertWithoutReviewsInput = {
    update: XOR<BusinessUpdateWithoutReviewsInput, BusinessUncheckedUpdateWithoutReviewsInput>
    create: XOR<BusinessCreateWithoutReviewsInput, BusinessUncheckedCreateWithoutReviewsInput>
    where?: BusinessWhereInput
  }

  export type BusinessUpdateToOneWithWhereWithoutReviewsInput = {
    where?: BusinessWhereInput
    data: XOR<BusinessUpdateWithoutReviewsInput, BusinessUncheckedUpdateWithoutReviewsInput>
  }

  export type BusinessUpdateWithoutReviewsInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    timelines?: TimelineUpdateManyWithoutBusinessNestedInput
    user?: UserUpdateOneRequiredWithoutBusinessesNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessUncheckedUpdateWithoutReviewsInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    timelines?: TimelineUncheckedUpdateManyWithoutBusinessNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutBusinessNestedInput
  }

  export type UserUpsertWithoutReviewsInput = {
    update: XOR<UserUpdateWithoutReviewsInput, UserUncheckedUpdateWithoutReviewsInput>
    create: XOR<UserCreateWithoutReviewsInput, UserUncheckedCreateWithoutReviewsInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutReviewsInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutReviewsInput, UserUncheckedUpdateWithoutReviewsInput>
  }

  export type UserUpdateWithoutReviewsInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutReviewsInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type UserCreateWithoutJobsInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutJobsInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutJobsInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutJobsInput, UserUncheckedCreateWithoutJobsInput>
  }

  export type UserUpsertWithoutJobsInput = {
    update: XOR<UserUpdateWithoutJobsInput, UserUncheckedUpdateWithoutJobsInput>
    create: XOR<UserCreateWithoutJobsInput, UserUncheckedCreateWithoutJobsInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutJobsInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutJobsInput, UserUncheckedUpdateWithoutJobsInput>
  }

  export type UserUpdateWithoutJobsInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutJobsInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type BusinessCreateWithoutUserInput = {
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewCreateNestedManyWithoutBusinessInput
    timelines?: TimelineCreateNestedManyWithoutBusinessInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutBusinessInput
  }

  export type BusinessUncheckedCreateWithoutUserInput = {
    id?: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutBusinessInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutBusinessInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutBusinessInput
  }

  export type BusinessCreateOrConnectWithoutUserInput = {
    where: BusinessWhereUniqueInput
    create: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput>
  }

  export type BusinessCreateManyUserInputEnvelope = {
    data: BusinessCreateManyUserInput | BusinessCreateManyUserInput[]
    skipDuplicates?: boolean
  }

  export type ScrapeJobCreateWithoutUserInput = {
    id: string
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
  }

  export type ScrapeJobUncheckedCreateWithoutUserInput = {
    id: string
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
  }

  export type ScrapeJobCreateOrConnectWithoutUserInput = {
    where: ScrapeJobWhereUniqueInput
    create: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput>
  }

  export type ScrapeJobCreateManyUserInputEnvelope = {
    data: ScrapeJobCreateManyUserInput | ScrapeJobCreateManyUserInput[]
    skipDuplicates?: boolean
  }

  export type BusinessReviewCreateWithoutUserInput = {
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutReviewsInput
  }

  export type BusinessReviewUncheckedCreateWithoutUserInput = {
    id?: number
    businessId: number
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type BusinessReviewCreateOrConnectWithoutUserInput = {
    where: BusinessReviewWhereUniqueInput
    create: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput>
  }

  export type BusinessReviewCreateManyUserInputEnvelope = {
    data: BusinessReviewCreateManyUserInput | BusinessReviewCreateManyUserInput[]
    skipDuplicates?: boolean
  }

  export type TimelineCreateWithoutUserInput = {
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutTimelinesInput
  }

  export type TimelineUncheckedCreateWithoutUserInput = {
    id?: number
    businessId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type TimelineCreateOrConnectWithoutUserInput = {
    where: TimelineWhereUniqueInput
    create: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput>
  }

  export type TimelineCreateManyUserInputEnvelope = {
    data: TimelineCreateManyUserInput | TimelineCreateManyUserInput[]
    skipDuplicates?: boolean
  }

  export type AutosenderLogCreateWithoutUserInput = {
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
    business: BusinessCreateNestedOneWithoutAutoLogsInput
  }

  export type AutosenderLogUncheckedCreateWithoutUserInput = {
    id?: number
    businessId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type AutosenderLogCreateOrConnectWithoutUserInput = {
    where: AutosenderLogWhereUniqueInput
    create: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput>
  }

  export type AutosenderLogCreateManyUserInputEnvelope = {
    data: AutosenderLogCreateManyUserInput | AutosenderLogCreateManyUserInput[]
    skipDuplicates?: boolean
  }

  export type AutosenderConfigCreateWithoutUserInput = {
    channelId?: string
    apiToken?: string
    messageTemplate?: string | null
    businessType?: string | null
    demoUrl?: string | null
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AutosenderConfigUncheckedCreateWithoutUserInput = {
    id?: number
    channelId?: string
    apiToken?: string
    messageTemplate?: string | null
    businessType?: string | null
    demoUrl?: string | null
    isActive?: boolean
    createdAt?: Date | string
    updatedAt?: Date | string
  }

  export type AutosenderConfigCreateOrConnectWithoutUserInput = {
    where: AutosenderConfigWhereUniqueInput
    create: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
  }

  export type BusinessUpsertWithWhereUniqueWithoutUserInput = {
    where: BusinessWhereUniqueInput
    update: XOR<BusinessUpdateWithoutUserInput, BusinessUncheckedUpdateWithoutUserInput>
    create: XOR<BusinessCreateWithoutUserInput, BusinessUncheckedCreateWithoutUserInput>
  }

  export type BusinessUpdateWithWhereUniqueWithoutUserInput = {
    where: BusinessWhereUniqueInput
    data: XOR<BusinessUpdateWithoutUserInput, BusinessUncheckedUpdateWithoutUserInput>
  }

  export type BusinessUpdateManyWithWhereWithoutUserInput = {
    where: BusinessScalarWhereInput
    data: XOR<BusinessUpdateManyMutationInput, BusinessUncheckedUpdateManyWithoutUserInput>
  }

  export type BusinessScalarWhereInput = {
    AND?: BusinessScalarWhereInput | BusinessScalarWhereInput[]
    OR?: BusinessScalarWhereInput[]
    NOT?: BusinessScalarWhereInput | BusinessScalarWhereInput[]
    id?: IntFilter<"Business"> | number
    userId?: IntFilter<"Business"> | number
    jobId?: StringNullableFilter<"Business"> | string | null
    name?: StringFilter<"Business"> | string
    slug?: StringNullableFilter<"Business"> | string | null
    phone?: StringNullableFilter<"Business"> | string | null
    address?: StringNullableFilter<"Business"> | string | null
    city?: StringNullableFilter<"Business"> | string | null
    state?: StringNullableFilter<"Business"> | string | null
    zip?: StringNullableFilter<"Business"> | string | null
    country?: StringNullableFilter<"Business"> | string | null
    website?: StringNullableFilter<"Business"> | string | null
    email?: StringNullableFilter<"Business"> | string | null
    rating?: FloatNullableFilter<"Business"> | number | null
    reviewCount?: IntNullableFilter<"Business"> | number | null
    category?: StringNullableFilter<"Business"> | string | null
    location?: StringNullableFilter<"Business"> | string | null
    source?: StringNullableFilter<"Business"> | string | null
    sourceUrl?: StringNullableFilter<"Business"> | string | null
    images?: StringNullableListFilter<"Business">
    createdAt?: DateTimeFilter<"Business"> | Date | string
    fingerprint?: StringFilter<"Business"> | string
    status?: EnumBusinessStatusFilter<"Business"> | $Enums.BusinessStatus
    leadStatus?: EnumLeadStatusNullableFilter<"Business"> | $Enums.LeadStatus | null
    leadValue?: FloatNullableFilter<"Business"> | number | null
    priority?: StringNullableFilter<"Business"> | string | null
    leadConvertedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    sentimentScore?: FloatNullableFilter<"Business"> | number | null
    positiveReviews?: IntNullableFilter<"Business"> | number | null
    negativeReviews?: IntNullableFilter<"Business"> | number | null
    websiteStatus?: StringNullableFilter<"Business"> | string | null
    language?: StringNullableFilter<"Business"> | string | null
    techStack?: StringNullableFilter<"Business"> | string | null
    hasSSL?: BoolNullableFilter<"Business"> | boolean | null
    hasTitle?: BoolNullableFilter<"Business"> | boolean | null
    hasMeta?: BoolNullableFilter<"Business"> | boolean | null
    h1Count?: IntNullableFilter<"Business"> | number | null
    seoScore?: IntNullableFilter<"Business"> | number | null
    loadTime?: FloatNullableFilter<"Business"> | number | null
    businessScore?: IntNullableFilter<"Business"> | number | null
    opportunity?: StringNullableFilter<"Business"> | string | null
    message?: StringNullableFilter<"Business"> | string | null
    isHotLead?: BoolNullableFilter<"Business"> | boolean | null
    leadReason?: StringNullableFilter<"Business"> | string | null
    lastAnalyzedAt?: DateTimeNullableFilter<"Business"> | Date | string | null
    websiteScreenshot?: StringNullableFilter<"Business"> | string | null
    screenshotDesktop?: StringNullableFilter<"Business"> | string | null
    screenshotTablet?: StringNullableFilter<"Business"> | string | null
    screenshotMobile?: StringNullableFilter<"Business"> | string | null
    businessType?: StringNullableFilter<"Business"> | string | null
    demoUrl?: StringNullableFilter<"Business"> | string | null
    messageSent?: BoolFilter<"Business"> | boolean
    lastMessageAt?: DateTimeNullableFilter<"Business"> | Date | string | null
  }

  export type ScrapeJobUpsertWithWhereUniqueWithoutUserInput = {
    where: ScrapeJobWhereUniqueInput
    update: XOR<ScrapeJobUpdateWithoutUserInput, ScrapeJobUncheckedUpdateWithoutUserInput>
    create: XOR<ScrapeJobCreateWithoutUserInput, ScrapeJobUncheckedCreateWithoutUserInput>
  }

  export type ScrapeJobUpdateWithWhereUniqueWithoutUserInput = {
    where: ScrapeJobWhereUniqueInput
    data: XOR<ScrapeJobUpdateWithoutUserInput, ScrapeJobUncheckedUpdateWithoutUserInput>
  }

  export type ScrapeJobUpdateManyWithWhereWithoutUserInput = {
    where: ScrapeJobScalarWhereInput
    data: XOR<ScrapeJobUpdateManyMutationInput, ScrapeJobUncheckedUpdateManyWithoutUserInput>
  }

  export type ScrapeJobScalarWhereInput = {
    AND?: ScrapeJobScalarWhereInput | ScrapeJobScalarWhereInput[]
    OR?: ScrapeJobScalarWhereInput[]
    NOT?: ScrapeJobScalarWhereInput | ScrapeJobScalarWhereInput[]
    id?: StringFilter<"ScrapeJob"> | string
    userId?: IntFilter<"ScrapeJob"> | number
    total?: IntFilter<"ScrapeJob"> | number
    saved?: IntFilter<"ScrapeJob"> | number
    duplicates?: IntFilter<"ScrapeJob"> | number
    current?: StringNullableFilter<"ScrapeJob"> | string | null
    status?: StringFilter<"ScrapeJob"> | string
    error?: StringNullableFilter<"ScrapeJob"> | string | null
    updatedAt?: DateTimeFilter<"ScrapeJob"> | Date | string
    createdAt?: DateTimeFilter<"ScrapeJob"> | Date | string
  }

  export type BusinessReviewUpsertWithWhereUniqueWithoutUserInput = {
    where: BusinessReviewWhereUniqueInput
    update: XOR<BusinessReviewUpdateWithoutUserInput, BusinessReviewUncheckedUpdateWithoutUserInput>
    create: XOR<BusinessReviewCreateWithoutUserInput, BusinessReviewUncheckedCreateWithoutUserInput>
  }

  export type BusinessReviewUpdateWithWhereUniqueWithoutUserInput = {
    where: BusinessReviewWhereUniqueInput
    data: XOR<BusinessReviewUpdateWithoutUserInput, BusinessReviewUncheckedUpdateWithoutUserInput>
  }

  export type BusinessReviewUpdateManyWithWhereWithoutUserInput = {
    where: BusinessReviewScalarWhereInput
    data: XOR<BusinessReviewUpdateManyMutationInput, BusinessReviewUncheckedUpdateManyWithoutUserInput>
  }

  export type TimelineUpsertWithWhereUniqueWithoutUserInput = {
    where: TimelineWhereUniqueInput
    update: XOR<TimelineUpdateWithoutUserInput, TimelineUncheckedUpdateWithoutUserInput>
    create: XOR<TimelineCreateWithoutUserInput, TimelineUncheckedCreateWithoutUserInput>
  }

  export type TimelineUpdateWithWhereUniqueWithoutUserInput = {
    where: TimelineWhereUniqueInput
    data: XOR<TimelineUpdateWithoutUserInput, TimelineUncheckedUpdateWithoutUserInput>
  }

  export type TimelineUpdateManyWithWhereWithoutUserInput = {
    where: TimelineScalarWhereInput
    data: XOR<TimelineUpdateManyMutationInput, TimelineUncheckedUpdateManyWithoutUserInput>
  }

  export type AutosenderLogUpsertWithWhereUniqueWithoutUserInput = {
    where: AutosenderLogWhereUniqueInput
    update: XOR<AutosenderLogUpdateWithoutUserInput, AutosenderLogUncheckedUpdateWithoutUserInput>
    create: XOR<AutosenderLogCreateWithoutUserInput, AutosenderLogUncheckedCreateWithoutUserInput>
  }

  export type AutosenderLogUpdateWithWhereUniqueWithoutUserInput = {
    where: AutosenderLogWhereUniqueInput
    data: XOR<AutosenderLogUpdateWithoutUserInput, AutosenderLogUncheckedUpdateWithoutUserInput>
  }

  export type AutosenderLogUpdateManyWithWhereWithoutUserInput = {
    where: AutosenderLogScalarWhereInput
    data: XOR<AutosenderLogUpdateManyMutationInput, AutosenderLogUncheckedUpdateManyWithoutUserInput>
  }

  export type AutosenderConfigUpsertWithoutUserInput = {
    update: XOR<AutosenderConfigUpdateWithoutUserInput, AutosenderConfigUncheckedUpdateWithoutUserInput>
    create: XOR<AutosenderConfigCreateWithoutUserInput, AutosenderConfigUncheckedCreateWithoutUserInput>
    where?: AutosenderConfigWhereInput
  }

  export type AutosenderConfigUpdateToOneWithWhereWithoutUserInput = {
    where?: AutosenderConfigWhereInput
    data: XOR<AutosenderConfigUpdateWithoutUserInput, AutosenderConfigUncheckedUpdateWithoutUserInput>
  }

  export type AutosenderConfigUpdateWithoutUserInput = {
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderConfigUncheckedUpdateWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    channelId?: StringFieldUpdateOperationsInput | string
    apiToken?: StringFieldUpdateOperationsInput | string
    messageTemplate?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    isActive?: BoolFieldUpdateOperationsInput | boolean
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessCreateWithoutTimelinesInput = {
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewCreateNestedManyWithoutBusinessInput
    user: UserCreateNestedOneWithoutBusinessesInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutBusinessInput
  }

  export type BusinessUncheckedCreateWithoutTimelinesInput = {
    id?: number
    userId: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutBusinessInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutBusinessInput
  }

  export type BusinessCreateOrConnectWithoutTimelinesInput = {
    where: BusinessWhereUniqueInput
    create: XOR<BusinessCreateWithoutTimelinesInput, BusinessUncheckedCreateWithoutTimelinesInput>
  }

  export type UserCreateWithoutTimelinesInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutTimelinesInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutTimelinesInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutTimelinesInput, UserUncheckedCreateWithoutTimelinesInput>
  }

  export type BusinessUpsertWithoutTimelinesInput = {
    update: XOR<BusinessUpdateWithoutTimelinesInput, BusinessUncheckedUpdateWithoutTimelinesInput>
    create: XOR<BusinessCreateWithoutTimelinesInput, BusinessUncheckedCreateWithoutTimelinesInput>
    where?: BusinessWhereInput
  }

  export type BusinessUpdateToOneWithWhereWithoutTimelinesInput = {
    where?: BusinessWhereInput
    data: XOR<BusinessUpdateWithoutTimelinesInput, BusinessUncheckedUpdateWithoutTimelinesInput>
  }

  export type BusinessUpdateWithoutTimelinesInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUpdateManyWithoutBusinessNestedInput
    user?: UserUpdateOneRequiredWithoutBusinessesNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessUncheckedUpdateWithoutTimelinesInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUncheckedUpdateManyWithoutBusinessNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutBusinessNestedInput
  }

  export type UserUpsertWithoutTimelinesInput = {
    update: XOR<UserUpdateWithoutTimelinesInput, UserUncheckedUpdateWithoutTimelinesInput>
    create: XOR<UserCreateWithoutTimelinesInput, UserUncheckedCreateWithoutTimelinesInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutTimelinesInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutTimelinesInput, UserUncheckedUpdateWithoutTimelinesInput>
  }

  export type UserUpdateWithoutTimelinesInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutTimelinesInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type UserCreateWithoutAutosenderConfigInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogCreateNestedManyWithoutUserInput
  }

  export type UserUncheckedCreateWithoutAutosenderConfigInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autoLogs?: AutosenderLogUncheckedCreateNestedManyWithoutUserInput
  }

  export type UserCreateOrConnectWithoutAutosenderConfigInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutAutosenderConfigInput, UserUncheckedCreateWithoutAutosenderConfigInput>
  }

  export type UserUpsertWithoutAutosenderConfigInput = {
    update: XOR<UserUpdateWithoutAutosenderConfigInput, UserUncheckedUpdateWithoutAutosenderConfigInput>
    create: XOR<UserCreateWithoutAutosenderConfigInput, UserUncheckedCreateWithoutAutosenderConfigInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutAutosenderConfigInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutAutosenderConfigInput, UserUncheckedUpdateWithoutAutosenderConfigInput>
  }

  export type UserUpdateWithoutAutosenderConfigInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutAutosenderConfigInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutUserNestedInput
  }

  export type BusinessCreateWithoutAutoLogsInput = {
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewCreateNestedManyWithoutBusinessInput
    timelines?: TimelineCreateNestedManyWithoutBusinessInput
    user: UserCreateNestedOneWithoutBusinessesInput
  }

  export type BusinessUncheckedCreateWithoutAutoLogsInput = {
    id?: number
    userId: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutBusinessInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutBusinessInput
  }

  export type BusinessCreateOrConnectWithoutAutoLogsInput = {
    where: BusinessWhereUniqueInput
    create: XOR<BusinessCreateWithoutAutoLogsInput, BusinessUncheckedCreateWithoutAutoLogsInput>
  }

  export type UserCreateWithoutAutoLogsInput = {
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewCreateNestedManyWithoutUserInput
    timelines?: TimelineCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigCreateNestedOneWithoutUserInput
  }

  export type UserUncheckedCreateWithoutAutoLogsInput = {
    id?: number
    email: string
    password: string
    role?: $Enums.UserRole
    createdAt?: Date | string
    businesses?: BusinessUncheckedCreateNestedManyWithoutUserInput
    jobs?: ScrapeJobUncheckedCreateNestedManyWithoutUserInput
    reviews?: BusinessReviewUncheckedCreateNestedManyWithoutUserInput
    timelines?: TimelineUncheckedCreateNestedManyWithoutUserInput
    autosenderConfig?: AutosenderConfigUncheckedCreateNestedOneWithoutUserInput
  }

  export type UserCreateOrConnectWithoutAutoLogsInput = {
    where: UserWhereUniqueInput
    create: XOR<UserCreateWithoutAutoLogsInput, UserUncheckedCreateWithoutAutoLogsInput>
  }

  export type BusinessUpsertWithoutAutoLogsInput = {
    update: XOR<BusinessUpdateWithoutAutoLogsInput, BusinessUncheckedUpdateWithoutAutoLogsInput>
    create: XOR<BusinessCreateWithoutAutoLogsInput, BusinessUncheckedCreateWithoutAutoLogsInput>
    where?: BusinessWhereInput
  }

  export type BusinessUpdateToOneWithWhereWithoutAutoLogsInput = {
    where?: BusinessWhereInput
    data: XOR<BusinessUpdateWithoutAutoLogsInput, BusinessUncheckedUpdateWithoutAutoLogsInput>
  }

  export type BusinessUpdateWithoutAutoLogsInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUpdateManyWithoutBusinessNestedInput
    user?: UserUpdateOneRequiredWithoutBusinessesNestedInput
  }

  export type BusinessUncheckedUpdateWithoutAutoLogsInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUncheckedUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutBusinessNestedInput
  }

  export type UserUpsertWithoutAutoLogsInput = {
    update: XOR<UserUpdateWithoutAutoLogsInput, UserUncheckedUpdateWithoutAutoLogsInput>
    create: XOR<UserCreateWithoutAutoLogsInput, UserUncheckedCreateWithoutAutoLogsInput>
    where?: UserWhereInput
  }

  export type UserUpdateToOneWithWhereWithoutAutoLogsInput = {
    where?: UserWhereInput
    data: XOR<UserUpdateWithoutAutoLogsInput, UserUncheckedUpdateWithoutAutoLogsInput>
  }

  export type UserUpdateWithoutAutoLogsInput = {
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUpdateManyWithoutUserNestedInput
    timelines?: TimelineUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUpdateOneWithoutUserNestedInput
  }

  export type UserUncheckedUpdateWithoutAutoLogsInput = {
    id?: IntFieldUpdateOperationsInput | number
    email?: StringFieldUpdateOperationsInput | string
    password?: StringFieldUpdateOperationsInput | string
    role?: EnumUserRoleFieldUpdateOperationsInput | $Enums.UserRole
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    businesses?: BusinessUncheckedUpdateManyWithoutUserNestedInput
    jobs?: ScrapeJobUncheckedUpdateManyWithoutUserNestedInput
    reviews?: BusinessReviewUncheckedUpdateManyWithoutUserNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutUserNestedInput
    autosenderConfig?: AutosenderConfigUncheckedUpdateOneWithoutUserNestedInput
  }

  export type BusinessReviewCreateManyBusinessInput = {
    id?: number
    userId?: number | null
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type TimelineCreateManyBusinessInput = {
    id?: number
    userId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type AutosenderLogCreateManyBusinessInput = {
    id?: number
    userId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type BusinessReviewUpdateWithoutBusinessInput = {
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    user?: UserUpdateOneWithoutReviewsNestedInput
  }

  export type BusinessReviewUncheckedUpdateWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: NullableIntFieldUpdateOperationsInput | number | null
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessReviewUncheckedUpdateManyWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: NullableIntFieldUpdateOperationsInput | number | null
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineUpdateWithoutBusinessInput = {
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    user?: UserUpdateOneRequiredWithoutTimelinesNestedInput
  }

  export type TimelineUncheckedUpdateWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineUncheckedUpdateManyWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogUpdateWithoutBusinessInput = {
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    user?: UserUpdateOneRequiredWithoutAutoLogsNestedInput
  }

  export type AutosenderLogUncheckedUpdateWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogUncheckedUpdateManyWithoutBusinessInput = {
    id?: IntFieldUpdateOperationsInput | number
    userId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessCreateManyUserInput = {
    id?: number
    jobId?: string | null
    name: string
    slug?: string | null
    phone?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    country?: string | null
    website?: string | null
    email?: string | null
    rating?: number | null
    reviewCount?: number | null
    category?: string | null
    location?: string | null
    source?: string | null
    sourceUrl?: string | null
    images?: BusinessCreateimagesInput | string[]
    createdAt?: Date | string
    fingerprint: string
    status?: $Enums.BusinessStatus
    leadStatus?: $Enums.LeadStatus | null
    leadValue?: number | null
    priority?: string | null
    leadConvertedAt?: Date | string | null
    sentimentScore?: number | null
    positiveReviews?: number | null
    negativeReviews?: number | null
    websiteStatus?: string | null
    language?: string | null
    techStack?: string | null
    hasSSL?: boolean | null
    hasTitle?: boolean | null
    hasMeta?: boolean | null
    h1Count?: number | null
    seoScore?: number | null
    loadTime?: number | null
    businessScore?: number | null
    opportunity?: string | null
    message?: string | null
    isHotLead?: boolean | null
    leadReason?: string | null
    lastAnalyzedAt?: Date | string | null
    websiteScreenshot?: string | null
    screenshotDesktop?: string | null
    screenshotTablet?: string | null
    screenshotMobile?: string | null
    businessType?: string | null
    demoUrl?: string | null
    messageSent?: boolean
    lastMessageAt?: Date | string | null
  }

  export type ScrapeJobCreateManyUserInput = {
    id: string
    total: number
    saved?: number
    duplicates?: number
    current?: string | null
    status: string
    error?: string | null
    updatedAt?: Date | string
    createdAt?: Date | string
  }

  export type BusinessReviewCreateManyUserInput = {
    id?: number
    businessId: number
    reviewerName?: string | null
    reviewerImage?: string | null
    rating?: number | null
    reviewText?: string | null
    reviewDate?: string | null
    profileLink?: string | null
    source?: string | null
    images?: BusinessReviewCreateimagesInput | string[]
    createdAt?: Date | string
  }

  export type TimelineCreateManyUserInput = {
    id?: number
    businessId: number
    type?: $Enums.TimelineType
    content?: string | null
    source?: string | null
    nextFollowUp?: Date | string | null
    createdAt?: Date | string
  }

  export type AutosenderLogCreateManyUserInput = {
    id?: number
    businessId: number
    phone: string
    message: string
    status: string
    error?: string | null
    createdAt?: Date | string
  }

  export type BusinessUpdateWithoutUserInput = {
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUpdateManyWithoutBusinessNestedInput
    autoLogs?: AutosenderLogUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessUncheckedUpdateWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    reviews?: BusinessReviewUncheckedUpdateManyWithoutBusinessNestedInput
    timelines?: TimelineUncheckedUpdateManyWithoutBusinessNestedInput
    autoLogs?: AutosenderLogUncheckedUpdateManyWithoutBusinessNestedInput
  }

  export type BusinessUncheckedUpdateManyWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    jobId?: NullableStringFieldUpdateOperationsInput | string | null
    name?: StringFieldUpdateOperationsInput | string
    slug?: NullableStringFieldUpdateOperationsInput | string | null
    phone?: NullableStringFieldUpdateOperationsInput | string | null
    address?: NullableStringFieldUpdateOperationsInput | string | null
    city?: NullableStringFieldUpdateOperationsInput | string | null
    state?: NullableStringFieldUpdateOperationsInput | string | null
    zip?: NullableStringFieldUpdateOperationsInput | string | null
    country?: NullableStringFieldUpdateOperationsInput | string | null
    website?: NullableStringFieldUpdateOperationsInput | string | null
    email?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewCount?: NullableIntFieldUpdateOperationsInput | number | null
    category?: NullableStringFieldUpdateOperationsInput | string | null
    location?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    sourceUrl?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    fingerprint?: StringFieldUpdateOperationsInput | string
    status?: EnumBusinessStatusFieldUpdateOperationsInput | $Enums.BusinessStatus
    leadStatus?: NullableEnumLeadStatusFieldUpdateOperationsInput | $Enums.LeadStatus | null
    leadValue?: NullableFloatFieldUpdateOperationsInput | number | null
    priority?: NullableStringFieldUpdateOperationsInput | string | null
    leadConvertedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    sentimentScore?: NullableFloatFieldUpdateOperationsInput | number | null
    positiveReviews?: NullableIntFieldUpdateOperationsInput | number | null
    negativeReviews?: NullableIntFieldUpdateOperationsInput | number | null
    websiteStatus?: NullableStringFieldUpdateOperationsInput | string | null
    language?: NullableStringFieldUpdateOperationsInput | string | null
    techStack?: NullableStringFieldUpdateOperationsInput | string | null
    hasSSL?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasTitle?: NullableBoolFieldUpdateOperationsInput | boolean | null
    hasMeta?: NullableBoolFieldUpdateOperationsInput | boolean | null
    h1Count?: NullableIntFieldUpdateOperationsInput | number | null
    seoScore?: NullableIntFieldUpdateOperationsInput | number | null
    loadTime?: NullableFloatFieldUpdateOperationsInput | number | null
    businessScore?: NullableIntFieldUpdateOperationsInput | number | null
    opportunity?: NullableStringFieldUpdateOperationsInput | string | null
    message?: NullableStringFieldUpdateOperationsInput | string | null
    isHotLead?: NullableBoolFieldUpdateOperationsInput | boolean | null
    leadReason?: NullableStringFieldUpdateOperationsInput | string | null
    lastAnalyzedAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    websiteScreenshot?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotDesktop?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotTablet?: NullableStringFieldUpdateOperationsInput | string | null
    screenshotMobile?: NullableStringFieldUpdateOperationsInput | string | null
    businessType?: NullableStringFieldUpdateOperationsInput | string | null
    demoUrl?: NullableStringFieldUpdateOperationsInput | string | null
    messageSent?: BoolFieldUpdateOperationsInput | boolean
    lastMessageAt?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
  }

  export type ScrapeJobUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScrapeJobUncheckedUpdateWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type ScrapeJobUncheckedUpdateManyWithoutUserInput = {
    id?: StringFieldUpdateOperationsInput | string
    total?: IntFieldUpdateOperationsInput | number
    saved?: IntFieldUpdateOperationsInput | number
    duplicates?: IntFieldUpdateOperationsInput | number
    current?: NullableStringFieldUpdateOperationsInput | string | null
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    updatedAt?: DateTimeFieldUpdateOperationsInput | Date | string
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessReviewUpdateWithoutUserInput = {
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutReviewsNestedInput
  }

  export type BusinessReviewUncheckedUpdateWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type BusinessReviewUncheckedUpdateManyWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    reviewerName?: NullableStringFieldUpdateOperationsInput | string | null
    reviewerImage?: NullableStringFieldUpdateOperationsInput | string | null
    rating?: NullableFloatFieldUpdateOperationsInput | number | null
    reviewText?: NullableStringFieldUpdateOperationsInput | string | null
    reviewDate?: NullableStringFieldUpdateOperationsInput | string | null
    profileLink?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    images?: BusinessReviewUpdateimagesInput | string[]
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineUpdateWithoutUserInput = {
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutTimelinesNestedInput
  }

  export type TimelineUncheckedUpdateWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type TimelineUncheckedUpdateManyWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    type?: EnumTimelineTypeFieldUpdateOperationsInput | $Enums.TimelineType
    content?: NullableStringFieldUpdateOperationsInput | string | null
    source?: NullableStringFieldUpdateOperationsInput | string | null
    nextFollowUp?: NullableDateTimeFieldUpdateOperationsInput | Date | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogUpdateWithoutUserInput = {
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
    business?: BusinessUpdateOneRequiredWithoutAutoLogsNestedInput
  }

  export type AutosenderLogUncheckedUpdateWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }

  export type AutosenderLogUncheckedUpdateManyWithoutUserInput = {
    id?: IntFieldUpdateOperationsInput | number
    businessId?: IntFieldUpdateOperationsInput | number
    phone?: StringFieldUpdateOperationsInput | string
    message?: StringFieldUpdateOperationsInput | string
    status?: StringFieldUpdateOperationsInput | string
    error?: NullableStringFieldUpdateOperationsInput | string | null
    createdAt?: DateTimeFieldUpdateOperationsInput | Date | string
  }



  /**
   * Batch Payload for updateMany & deleteMany & createMany
   */

  export type BatchPayload = {
    count: number
  }

  /**
   * DMMF
   */
  export const dmmf: runtime.BaseDMMF
}