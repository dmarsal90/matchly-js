import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
export const show = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/alerts/{savedSearch}/unsubscribe',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
show.url = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { savedSearch: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { savedSearch: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            savedSearch: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        savedSearch: typeof args.savedSearch === 'object'
        ? args.savedSearch.id
        : args.savedSearch,
    }

    return show.definition.url
            .replace('{savedSearch}', parsedArgs.savedSearch.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
show.get = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
show.head = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
const showForm = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
showForm.get = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::show
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
showForm.head = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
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
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::oneClick
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:28
* @route '/alerts/{savedSearch}/unsubscribe'
*/
export const oneClick = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: oneClick.url(args, options),
    method: 'post',
})

oneClick.definition = {
    methods: ["post"],
    url: '/alerts/{savedSearch}/unsubscribe',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::oneClick
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:28
* @route '/alerts/{savedSearch}/unsubscribe'
*/
oneClick.url = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { savedSearch: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { savedSearch: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            savedSearch: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        savedSearch: typeof args.savedSearch === 'object'
        ? args.savedSearch.id
        : args.savedSearch,
    }

    return oneClick.definition.url
            .replace('{savedSearch}', parsedArgs.savedSearch.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::oneClick
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:28
* @route '/alerts/{savedSearch}/unsubscribe'
*/
oneClick.post = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: oneClick.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::oneClick
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:28
* @route '/alerts/{savedSearch}/unsubscribe'
*/
const oneClickForm = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: oneClick.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::oneClick
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:28
* @route '/alerts/{savedSearch}/unsubscribe'
*/
oneClickForm.post = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: oneClick.url(args, options),
    method: 'post',
})

oneClick.form = oneClickForm

const UnsubscribeController = { show, oneClick }

export default UnsubscribeController