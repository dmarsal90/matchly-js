import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
import unsubscribeAffe48 from './unsubscribe'
/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
export const unsubscribe = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: unsubscribe.url(args, options),
    method: 'get',
})

unsubscribe.definition = {
    methods: ["get","head"],
    url: '/alerts/{savedSearch}/unsubscribe',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
unsubscribe.url = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return unsubscribe.definition.url
            .replace('{savedSearch}', parsedArgs.savedSearch.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
unsubscribe.get = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: unsubscribe.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
unsubscribe.head = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: unsubscribe.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
const unsubscribeForm = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: unsubscribe.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
unsubscribeForm.get = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: unsubscribe.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\UnsubscribeController::unsubscribe
* @see app/Modules/Alerts/Http/Controllers/UnsubscribeController.php:20
* @route '/alerts/{savedSearch}/unsubscribe'
*/
unsubscribeForm.head = (args: { savedSearch: number | { id: number } } | [savedSearch: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: unsubscribe.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

unsubscribe.form = unsubscribeForm

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/alerts',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::index
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:24
* @route '/alerts'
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
* @see \App\Modules\Alerts\Http\Controllers\AlertController::store
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:50
* @route '/alerts'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/alerts',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::store
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:50
* @route '/alerts'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::store
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:50
* @route '/alerts'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::store
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:50
* @route '/alerts'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::store
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:50
* @route '/alerts'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::update
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:72
* @route '/alerts/{alert}'
*/
export const update = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/alerts/{alert}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::update
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:72
* @route '/alerts/{alert}'
*/
update.url = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { alert: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { alert: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            alert: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        alert: typeof args.alert === 'object'
        ? args.alert.id
        : args.alert,
    }

    return update.definition.url
            .replace('{alert}', parsedArgs.alert.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::update
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:72
* @route '/alerts/{alert}'
*/
update.put = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::update
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:72
* @route '/alerts/{alert}'
*/
const updateForm = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::update
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:72
* @route '/alerts/{alert}'
*/
updateForm.put = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::destroy
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:87
* @route '/alerts/{alert}'
*/
export const destroy = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/alerts/{alert}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::destroy
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:87
* @route '/alerts/{alert}'
*/
destroy.url = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { alert: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { alert: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            alert: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        alert: typeof args.alert === 'object'
        ? args.alert.id
        : args.alert,
    }

    return destroy.definition.url
            .replace('{alert}', parsedArgs.alert.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::destroy
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:87
* @route '/alerts/{alert}'
*/
destroy.delete = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::destroy
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:87
* @route '/alerts/{alert}'
*/
const destroyForm = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Alerts\Http\Controllers\AlertController::destroy
* @see app/Modules/Alerts/Http/Controllers/AlertController.php:87
* @route '/alerts/{alert}'
*/
destroyForm.delete = (args: { alert: number | { id: number } } | [alert: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const alerts = {
    unsubscribe: Object.assign(unsubscribe, unsubscribeAffe48),
    index: Object.assign(index, index),
    store: Object.assign(store, store),
    update: Object.assign(update, update),
    destroy: Object.assign(destroy, destroy),
}

export default alerts