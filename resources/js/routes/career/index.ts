import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import cv from './cv'
/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
export const edit = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

edit.definition = {
    methods: ["get","head"],
    url: '/profile',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
edit.url = (options?: RouteQueryOptions) => {
    return edit.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
edit.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
edit.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: edit.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
const editForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
*/
editForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::edit
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:23
* @route '/profile'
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
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::update
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:56
* @route '/profile'
*/
export const update = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/profile',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::update
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:56
* @route '/profile'
*/
update.url = (options?: RouteQueryOptions) => {
    return update.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::update
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:56
* @route '/profile'
*/
update.put = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::update
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:56
* @route '/profile'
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
* @see \App\Modules\Profiles\Http\Controllers\ProfileController::update
* @see app/Modules/Profiles/Http/Controllers/ProfileController.php:56
* @route '/profile'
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

const career = {
    edit: Object.assign(edit, edit),
    update: Object.assign(update, update),
    cv: Object.assign(cv, cv),
}

export default career