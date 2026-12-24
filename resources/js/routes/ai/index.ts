import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import key from './key'
/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
export const edit = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

edit.definition = {
    methods: ["get","head"],
    url: '/settings/ai',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
edit.url = (options?: RouteQueryOptions) => {
    return edit.definition.url + queryParams(options)
}

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
edit.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
edit.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: edit.url(options),
    method: 'head',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
const editForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
*/
editForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::edit
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:20
* @route '/settings/ai'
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

const ai = {
    edit: Object.assign(edit, edit),
    key: Object.assign(key, key),
}

export default ai