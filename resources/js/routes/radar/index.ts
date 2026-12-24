import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/radar',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::index
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:22
* @route '/radar'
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

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::store
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:35
* @route '/radar'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/radar',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::store
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:35
* @route '/radar'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::store
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:35
* @route '/radar'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::store
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:35
* @route '/radar'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::store
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:35
* @route '/radar'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::destroy
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:52
* @route '/radar/{follow}'
*/
export const destroy = (args: { follow: number | { id: number } } | [follow: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/radar/{follow}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::destroy
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:52
* @route '/radar/{follow}'
*/
destroy.url = (args: { follow: number | { id: number } } | [follow: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { follow: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { follow: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            follow: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        follow: typeof args.follow === 'object'
        ? args.follow.id
        : args.follow,
    }

    return destroy.definition.url
            .replace('{follow}', parsedArgs.follow.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::destroy
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:52
* @route '/radar/{follow}'
*/
destroy.delete = (args: { follow: number | { id: number } } | [follow: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::destroy
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:52
* @route '/radar/{follow}'
*/
const destroyForm = (args: { follow: number | { id: number } } | [follow: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\CompanyRadarController::destroy
* @see app/Modules/Alerts/Http/Controllers/CompanyRadarController.php:52
* @route '/radar/{follow}'
*/
destroyForm.delete = (args: { follow: number | { id: number } } | [follow: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const radar = {
    index: Object.assign(index, index),
    store: Object.assign(store, store),
    destroy: Object.assign(destroy, destroy),
}

export default radar