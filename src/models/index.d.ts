import { ModelInit, MutableModel, __modelMeta__, ManagedIdentifier } from "@aws-amplify/datastore";
// @ts-ignore
import { LazyLoading, LazyLoadingDisabled, AsyncCollection, AsyncItem } from "@aws-amplify/datastore";





type EagerCompany = {
  readonly [__modelMeta__]: {
    identifier: ManagedIdentifier<Company, 'id'>;
    readOnlyFields: 'createdAt' | 'updatedAt';
  };
  readonly id: string;
  readonly name: string;
  readonly valuation?: number | null;
  readonly shares?: number | null;
  readonly investors?: (Investment | null)[] | null;
  readonly createdAt?: string | null;
  readonly updatedAt?: string | null;
}

type LazyCompany = {
  readonly [__modelMeta__]: {
    identifier: ManagedIdentifier<Company, 'id'>;
    readOnlyFields: 'createdAt' | 'updatedAt';
  };
  readonly id: string;
  readonly name: string;
  readonly valuation?: number | null;
  readonly shares?: number | null;
  readonly investors: AsyncCollection<Investment>;
  readonly createdAt?: string | null;
  readonly updatedAt?: string | null;
}

export declare type Company = LazyLoading extends LazyLoadingDisabled ? EagerCompany : LazyCompany

export declare const Company: (new (init: ModelInit<Company>) => Company) & {
  copyOf(source: Company, mutator: (draft: MutableModel<Company>) => MutableModel<Company> | void): Company;
}

type EagerInvestment = {
  readonly [__modelMeta__]: {
    identifier: ManagedIdentifier<Investment, 'id'>;
    readOnlyFields: 'createdAt' | 'updatedAt';
  };
  readonly id: string;
  readonly companyID: string;
  readonly userID: string;
  readonly amount?: number | null;
  readonly company?: Company | null;
  readonly createdAt?: string | null;
  readonly updatedAt?: string | null;
}

type LazyInvestment = {
  readonly [__modelMeta__]: {
    identifier: ManagedIdentifier<Investment, 'id'>;
    readOnlyFields: 'createdAt' | 'updatedAt';
  };
  readonly id: string;
  readonly companyID: string;
  readonly userID: string;
  readonly amount?: number | null;
  readonly company: AsyncItem<Company | undefined>;
  readonly createdAt?: string | null;
  readonly updatedAt?: string | null;
}

export declare type Investment = LazyLoading extends LazyLoadingDisabled ? EagerInvestment : LazyInvestment

export declare const Investment: (new (init: ModelInit<Investment>) => Investment) & {
  copyOf(source: Investment, mutator: (draft: MutableModel<Investment>) => MutableModel<Investment> | void): Investment;
}