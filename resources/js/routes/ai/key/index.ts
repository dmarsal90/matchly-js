import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../wayfinder'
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

const key = {
    update: Object.assign(update, update),
    destroy: Object.assign(destroy, destroy),
}

export default key