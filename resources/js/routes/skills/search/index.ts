import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../wayfinder'
/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::update
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:18
* @route '/profile/search'
*/
export const update = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/profile/search',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::update
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:18
* @route '/profile/search'
*/
update.url = (options?: RouteQueryOptions) => {
    return update.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::update
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:18
* @route '/profile/search'
*/
update.put = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(options),
    method: 'put',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::update
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:18
* @route '/profile/search'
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
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::update
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:18
* @route '/profile/search'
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
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::regenerate
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:27
* @route '/profile/search/regenerate'
*/
export const regenerate = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: regenerate.url(options),
    method: 'post',
})

regenerate.definition = {
    methods: ["post"],
    url: '/profile/search/regenerate',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::regenerate
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:27
* @route '/profile/search/regenerate'
*/
regenerate.url = (options?: RouteQueryOptions) => {
    return regenerate.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::regenerate
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:27
* @route '/profile/search/regenerate'
*/
regenerate.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: regenerate.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::regenerate
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:27
* @route '/profile/search/regenerate'
*/
const regenerateForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: regenerate.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SearchProfileController::regenerate
* @see app/Modules/Profiles/Http/Controllers/SearchProfileController.php:27
* @route '/profile/search/regenerate'
*/
regenerateForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: regenerate.url(options),
    method: 'post',
})

regenerate.form = regenerateForm

const search = {
    update: Object.assign(update, update),
    regenerate: Object.assign(regenerate, regenerate),
}

export default search