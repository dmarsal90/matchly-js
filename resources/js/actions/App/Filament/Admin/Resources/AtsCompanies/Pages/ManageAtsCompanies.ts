import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../../wayfinder'
/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
const ManageAtsCompanies = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageAtsCompanies.url(options),
    method: 'get',
})

ManageAtsCompanies.definition = {
    methods: ["get","head"],
    url: '/admin/ats-companies',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
ManageAtsCompanies.url = (options?: RouteQueryOptions) => {
    return ManageAtsCompanies.definition.url + queryParams(options)
}

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
ManageAtsCompanies.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageAtsCompanies.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
ManageAtsCompanies.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ManageAtsCompanies.url(options),
    method: 'head',
})

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
const ManageAtsCompaniesForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageAtsCompanies.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
ManageAtsCompaniesForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageAtsCompanies.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\AtsCompanies\Pages\ManageAtsCompanies::__invoke
* @see app/Filament/Admin/Resources/AtsCompanies/Pages/ManageAtsCompanies.php:7
* @route '/admin/ats-companies'
*/
ManageAtsCompaniesForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageAtsCompanies.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ManageAtsCompanies.form = ManageAtsCompaniesForm

export default ManageAtsCompanies