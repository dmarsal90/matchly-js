import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
export const show = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/shared/{token}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
show.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { token: args }
    }

    if (Array.isArray(args)) {
        args = {
            token: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: args.token,
    }

    return show.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
show.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
show.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
const showForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
showForm.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::show
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:42
* @route '/shared/{token}'
*/
showForm.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

show.form = showForm

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::store
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/insights/share',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::store
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::store
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::store
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::store
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:20
* @route '/insights/share'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
export const destroy = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/insights/share/{report}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroy.url = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { report: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { report: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            report: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        report: typeof args.report === 'object'
        ? args.report.id
        : args.report,
    }

    return destroy.definition.url
            .replace('{report}', parsedArgs.report.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroy.delete = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
const destroyForm = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroyForm.delete = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const SharedReportController = { show, store, destroy }

export default SharedReportController