import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import imports from './imports'
import sources from './sources'
import search from './search'
/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/profile/skills',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\SkillsController::index
* @see app/Modules/Profiles/Http/Controllers/SkillsController.php:31
* @route '/profile/skills'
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

const skills = {
    index: Object.assign(index, index),
    imports: Object.assign(imports, imports),
    sources: Object.assign(sources, sources),
    search: Object.assign(search, search),
}

export default skills