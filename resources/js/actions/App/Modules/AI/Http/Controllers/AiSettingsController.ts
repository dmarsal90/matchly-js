import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../wayfinder'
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

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::update
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:34
* @route '/settings/ai/key'
*/
export const update = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/settings/ai/key',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::update
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:34
* @route '/settings/ai/key'
*/
update.url = (options?: RouteQueryOptions) => {
    return update.definition.url + queryParams(options)
}

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::update
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:34
* @route '/settings/ai/key'
*/
update.put = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::update
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:34
* @route '/settings/ai/key'
*/
const updateForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::update
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:34
* @route '/settings/ai/key'
*/
updateForm.put = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::destroy
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:43
* @route '/settings/ai/key'
*/
export const destroy = (options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/settings/ai/key',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::destroy
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:43
* @route '/settings/ai/key'
*/
destroy.url = (options?: RouteQueryOptions) => {
    return destroy.definition.url + queryParams(options)
}

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::destroy
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:43
* @route '/settings/ai/key'
*/
destroy.delete = (options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(options),
    method: 'delete',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::destroy
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:43
* @route '/settings/ai/key'
*/
const destroyForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\AI\Http\Controllers\AiSettingsController::destroy
* @see app/Modules/AI/Http/Controllers/AiSettingsController.php:43
* @route '/settings/ai/key'
*/
destroyForm.delete = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const AiSettingsController = { edit, update, destroy }

export default AiSettingsController