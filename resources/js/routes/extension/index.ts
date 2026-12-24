import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
import api from './api'
/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
export const edit = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

edit.definition = {
    methods: ["get","head"],
    url: '/settings/extension',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
edit.url = (options?: RouteQueryOptions) => {
    return edit.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
edit.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
edit.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: edit.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
const editForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
editForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::edit
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:19
* @route '/settings/extension'
*/
editForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

edit.form = editForm

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::store
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:35
* @route '/settings/extension'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/settings/extension',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::store
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:35
* @route '/settings/extension'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::store
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:35
* @route '/settings/extension'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::store
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:35
* @route '/settings/extension'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::store
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:35
* @route '/settings/extension'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::destroy
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:44
* @route '/settings/extension/{token}'
*/
export const destroy = (args: { token: number | { id: number } } | [token: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/settings/extension/{token}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::destroy
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:44
* @route '/settings/extension/{token}'
*/
destroy.url = (args: { token: number | { id: number } } | [token: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { token: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { token: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            token: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: typeof args.token === 'object'
        ? args.token.id
        : args.token,
    }

    return destroy.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::destroy
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:44
* @route '/settings/extension/{token}'
*/
destroy.delete = (args: { token: number | { id: number } } | [token: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::destroy
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:44
* @route '/settings/extension/{token}'
*/
const destroyForm = (args: { token: number | { id: number } } | [token: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Identity\Http\Controllers\Settings\ExtensionController::destroy
* @see app/Modules/Identity/Http/Controllers/Settings/ExtensionController.php:44
* @route '/settings/extension/{token}'
*/
destroyForm.delete = (args: { token: number | { id: number } } | [token: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const extension = {
    edit: Object.assign(edit, edit),
    store: Object.assign(store, store),
    destroy: Object.assign(destroy, destroy),
    api: Object.assign(api, api),
}

export default extension