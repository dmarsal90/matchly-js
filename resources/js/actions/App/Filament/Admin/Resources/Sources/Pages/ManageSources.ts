import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../../wayfinder'
/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
const ManageSources = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageSources.url(options),
    method: 'get',
})

ManageSources.definition = {
    methods: ["get","head"],
    url: '/admin/sources',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
ManageSources.url = (options?: RouteQueryOptions) => {
    return ManageSources.definition.url + queryParams(options)
}

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
ManageSources.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageSources.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
ManageSources.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ManageSources.url(options),
    method: 'head',
})

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
const ManageSourcesForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageSources.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
ManageSourcesForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageSources.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\Sources\Pages\ManageSources::__invoke
* @see app/Filament/Admin/Resources/Sources/Pages/ManageSources.php:7
* @route '/admin/sources'
*/
ManageSourcesForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageSources.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ManageSources.form = ManageSourcesForm

export default ManageSources