import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Modules\Profiles\Http\Controllers\SourceDataController::destroy
* @see app/Modules/Profiles/Http/Controllers/SourceDataController.php:16
* @route '/profile/sources/{source}'
*/
export const destroy = (args: { source: string | number } | [source: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/profile/sources/{source}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\SourceDataController::destroy
* @see app/Modules/Profiles/Http/Controllers/SourceDataController.php:16
* @route '/profile/sources/{source}'
*/
destroy.url = (args: { source: string | number } | [source: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { source: args }
    }

    if (Array.isArray(args)) {
        args = {
            source: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        source: args.source,
    }

    return destroy.definition.url
            .replace('{source}', parsedArgs.source.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\SourceDataController::destroy
* @see app/Modules/Profiles/Http/Controllers/SourceDataController.php:16
* @route '/profile/sources/{source}'
*/
destroy.delete = (args: { source: string | number } | [source: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SourceDataController::destroy
* @see app/Modules/Profiles/Http/Controllers/SourceDataController.php:16
* @route '/profile/sources/{source}'
*/
const destroyForm = (args: { source: string | number } | [source: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SourceDataController::destroy
* @see app/Modules/Profiles/Http/Controllers/SourceDataController.php:16
* @route '/profile/sources/{source}'
*/
destroyForm.delete = (args: { source: string | number } | [source: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const sources = {
    destroy: Object.assign(destroy, destroy),
}

export default sources