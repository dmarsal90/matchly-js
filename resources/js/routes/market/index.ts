import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/market',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Matching\Http\Controllers\MarketController::index
* @see app/Modules/Matching/Http/Controllers/MarketController.php:17
* @route '/market'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

const market = {
    index: Object.assign(index, index),
}

export default market